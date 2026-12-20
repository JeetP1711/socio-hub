import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'state.dart';

final _inr = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);
String money(dynamic n) => _inr.format(num.tryParse('$n') ?? 0);
String fmtDate(String? d, [String f = 'd MMM yyyy']) => d == null ? '—' : DateFormat(f).format(DateTime.parse(d).toLocal());
String fmtDateTime(String? d) => fmtDate(d, 'd MMM, h:mm a');
String titleCase(String? s) =>
    (s ?? '').replaceAll('_', ' ').split(' ').map((w) => w.isEmpty ? w : w[0].toUpperCase() + w.substring(1)).join(' ');
String ago(String? d) {
  if (d == null) return '—';
  final diff = DateTime.now().difference(DateTime.parse(d).toLocal());
  if (diff.inMinutes < 1) return 'just now';
  if (diff.inHours < 1) return '${diff.inMinutes}m ago';
  if (diff.inDays < 1) return '${diff.inHours}h ago';
  if (diff.inDays < 30) return '${diff.inDays}d ago';
  return fmtDate(d);
}

String flatLabel(Map? f) {
  if (f == null) return '—';
  final b = (f['blocks'] as Map?)?['name'];
  return b != null ? '$b-${f['number']}' : '${f['number'] ?? '—'}';
}

String errText(Object e) {
  if (e is PostgrestException) {
    if (e.code == '23P01') return 'That time slot is already booked';
    if (e.code == '23505') return 'This already exists';
    return e.message;
  }
  if (e is AuthException) return e.message;
  return 'Something went wrong';
}

void toast(BuildContext context, String msg, {bool error = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(msg), backgroundColor: error ? Colors.red.shade700 : null));
}

/// Run a Supabase call, show a toast on error / success. Returns true on success.
Future<bool> run(BuildContext context, Future<dynamic> Function() fn, {String? ok}) async {
  try {
    await fn();
    if (ok != null && context.mounted) toast(context, ok);
    return true;
  } catch (e) {
    if (context.mounted) toast(context, errText(e), error: true);
    return false;
  }
}

/// Fetches with [fetch] and re-fetches whenever any of [tables] change for the current society.
/// This is what makes web and Android stay in sync live.
class LiveQuery<T> extends StatefulWidget {
  final List<String> tables;
  final Future<T> Function() fetch;
  final Widget Function(BuildContext, T data, Future<void> Function() refresh) builder;
  final Object? cacheKey;
  const LiveQuery({super.key, required this.tables, required this.fetch, required this.builder, this.cacheKey});

  @override
  State<LiveQuery<T>> createState() => _LiveQueryState<T>();
}

class _LiveQueryState<T> extends State<LiveQuery<T>> {
  T? data;
  Object? error;
  RealtimeChannel? chan;

  @override
  void initState() {
    super.initState();
    _load();
    _subscribe();
  }

  @override
  void didUpdateWidget(covariant LiveQuery<T> old) {
    super.didUpdateWidget(old);
    if (old.cacheKey != widget.cacheKey) _load();
  }

  void _subscribe() {
    final sid = AppState.I.sid;
    if (sid.isEmpty || widget.tables.isEmpty) return;
    var c = sb.channel('live:${widget.tables.join(',')}:$sid:${identityHashCode(this)}');
    for (final t in widget.tables) {
      c = c.onPostgresChanges(
        event: PostgresChangeEvent.all,
        schema: 'public',
        table: t,
        filter: PostgresChangeFilter(type: PostgresChangeFilterType.eq, column: 'society_id', value: sid),
        callback: (_) => _load(),
      );
    }
    chan = c..subscribe();
  }

  Future<void> _load() async {
    try {
      final d = await widget.fetch();
      if (mounted) {
        setState(() {
          data = d;
          error = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => error = e);
    }
  }

  @override
  void dispose() {
    if (chan != null) sb.removeChannel(chan!);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (error != null && data == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(errText(error!), textAlign: TextAlign.center),
            const SizedBox(height: 12),
            OutlinedButton(onPressed: _load, child: const Text('Retry')),
          ]),
        ),
      );
    }
    if (data == null) return const Center(child: CircularProgressIndicator(strokeWidth: 2));
    return widget.builder(context, data as T, _load);
  }
}
