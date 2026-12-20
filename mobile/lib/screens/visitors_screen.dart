import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:url_launcher/url_launcher.dart';
import '../data.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

class VisitorsScreen extends StatefulWidget {
  const VisitorsScreen({super.key});
  @override
  State<VisitorsScreen> createState() => _VisitorsScreenState();
}

class _VisitorsScreenState extends State<VisitorsScreen> {
  String tab = 'now';
  final code = TextEditingController();

  Future<void> setStatus(Map v, String status) async {
    final patch = <String, dynamic>{'status': status};
    if (status == 'inside') patch['checked_in_at'] = DateTime.now().toUtc().toIso8601String();
    if (status == 'left') patch['checked_out_at'] = DateTime.now().toUtc().toIso8601String();
    await run(context, () => sb.from('visitors').update(patch).eq('id', v['id']));
  }

  Future<void> checkIn() async {
    try {
      final v = await sb.rpc('visitor_check_in', params: {'p_society': AppState.I.sid, 'p_code': code.text.trim()});
      code.clear();
      if (mounted) toast(context, '${v['name']} checked in');
    } catch (e) {
      if (mounted) toast(context, errText(e), error: true);
    }
  }

  Future<void> add(List flats) async {
    final s = AppState.I;
    final gate = s.isGate;
    final flatOpts = (gate ? flats : flats.where((f) => f['id'] == s.current!.flatId)).map((f) => (f['id'] as String, flatLabel(f))).toList();
    if (!gate && flatOpts.isEmpty) return toast(context, 'You have no flat assigned yet', error: true);
    final f = await showFormSheet(context, title: gate ? 'Log visitor entry' : 'Pre-approve a guest', submit: gate ? 'Save' : 'Create pass', fields: [
      const FieldDef('name', 'Name', required: true),
      const FieldDef('phone', 'Phone', type: 'phone'),
      FieldDef('kind', 'Type', type: 'select', options: opts(['guest', 'delivery', 'cab', 'service', 'other']), required: true, initial: 'guest'),
      FieldDef('flat_id', 'Flat', type: 'select', options: flatOpts, required: true, initial: gate ? null : s.current!.flatId),
      const FieldDef('vehicle_no', 'Vehicle no.'),
      const FieldDef('purpose', 'Purpose'),
      if (gate) const FieldDef('needs_approval', 'Ask resident to approve first', type: 'bool') else const FieldDef('expected_at', 'Expected at', type: 'datetime'),
    ]);
    if (f == null || !mounted) return;
    final ask = f.remove('needs_approval') == true;
    final row = {
      ...f,
      'society_id': s.sid,
      'vehicle_no': (f['vehicle_no'] as String?)?.toUpperCase(),
      'status': gate ? (ask ? 'waiting' : 'inside') : 'expected',
      if (gate && !ask) 'checked_in_at': DateTime.now().toUtc().toIso8601String(),
    };
    try {
      final v = await sb.from('visitors').insert(row).select('*, flats(number, blocks(name))').single();
      if (!gate && mounted) showPass(v);
    } catch (e) {
      if (mounted) toast(context, errText(e), error: true);
    }
  }

  void showPass(Map v) {
    showModalBottomSheet(
      context: context,
      builder: (_) => Padding(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 32),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text('Guest pass for ${v['name']}', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
          const SizedBox(height: 18),
          Text(v['pass_code'], style: const TextStyle(fontSize: 46, letterSpacing: 10, fontWeight: FontWeight.w700, color: AppColors.brand))
              .animate()
              .fadeIn()
              .scaleXY(begin: .8, end: 1, curve: Curves.easeOutBack),
          const SizedBox(height: 8),
          Text('Show this code at the gate', style: TextStyle(color: mutedColor(context))),
          const SizedBox(height: 20),
          Row(children: [
            Expanded(child: OutlinedButton.icon(icon: const Icon(Icons.copy, size: 18), label: const Text('Copy'), onPressed: () => Clipboard.setData(ClipboardData(text: v['pass_code'])))),
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton.icon(
                icon: const Icon(Icons.send, size: 18),
                label: const Text('WhatsApp'),
                onPressed: () {
                  final phone = (v['phone'] as String? ?? '').replaceAll(RegExp(r'\D'), '');
                  final to = phone.length >= 10 ? '91${phone.substring(phone.length - 10)}' : '';
                  launchUrl(Uri.parse('https://wa.me/$to?text=${Uri.encodeComponent('Your entry code for ${flatLabel(v['flats'])} is ${v['pass_code']}. Show it at the gate.')}'),
                      mode: LaunchMode.externalApplication);
                },
              ),
            ),
          ]),
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return LiveQuery<List>(
      tables: const ['visitors'],
      fetch: () async => await sb.from('visitors').select('*, flats(number, blocks(name))').eq('society_id', s.sid).order('created_at', ascending: false).limit(300),
      builder: (context, all, refresh) {
        final rows = all.where((v) => switch (tab) {
              'now' => ['inside', 'waiting'].contains(v['status']),
              'expected' => v['status'] == 'expected',
              _ => ['left', 'denied', 'cancelled'].contains(v['status']),
            }).toList();
        return Scaffold(
          appBar: AppBar(title: const Text('Visitors')),
          floatingActionButton: FutureBuilder(
            future: sb.from('flats').select('id, number, blocks(name)').eq('society_id', s.sid).order('number'),
            builder: (c, snap) => FloatingActionButton.extended(
              onPressed: () => add(snap.data ?? []),
              icon: const Icon(Icons.person_add_alt),
              label: Text(s.isGate ? 'Log entry' : 'Pre-approve'),
            ),
          ),
          body: RefreshIndicator(
            onRefresh: refresh,
            child: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 100), children: [
              if (s.isGate)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Row(children: [
                      Expanded(
                        child: TextField(
                          controller: code,
                          keyboardType: TextInputType.number,
                          maxLength: 6,
                          style: const TextStyle(letterSpacing: 8, fontWeight: FontWeight.w600, fontSize: 18),
                          decoration: const InputDecoration(hintText: 'Guest code', counterText: '', prefixIcon: Icon(Icons.key)),
                        ),
                      ),
                      const SizedBox(width: 10),
                      FilledButton(onPressed: checkIn, child: const Text('Check in')),
                    ]),
                  ),
                ),
              const SizedBox(height: 12),
              SegmentedButton<String>(
                segments: [
                  ButtonSegment(value: 'now', label: Text('Inside (${all.where((v) => ['inside', 'waiting'].contains(v['status'])).length})')),
                  ButtonSegment(value: 'expected', label: Text('Expected (${all.where((v) => v['status'] == 'expected').length})')),
                  const ButtonSegment(value: 'history', label: Text('History')),
                ],
                selected: {tab},
                showSelectedIcon: false,
                onSelectionChanged: (v) => setState(() => tab = v.first),
              ),
              const SizedBox(height: 12),
              if (rows.isEmpty) const Card(child: EmptyState(icon: Icons.shield_outlined, title: 'No visitors here')),
              for (final (i, v) in rows.indexed)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [
                          Avatar(v['name']),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(v['name'], style: const TextStyle(fontWeight: FontWeight.w600)),
                              Text('${titleCase(v['kind'])} · ${flatLabel(v['flats'])}${v['vehicle_no'] != null ? ' · ${v['vehicle_no']}' : ''}',
                                  style: TextStyle(fontSize: 12, color: mutedColor(context))),
                            ]),
                          ),
                          StatusBadge(v['status']),
                        ]),
                        const SizedBox(height: 8),
                        Text(
                          tab == 'expected' ? 'Expected ${fmtDateTime(v['expected_at'] ?? v['created_at'])} · code ${v['pass_code']}' : 'In ${fmtDateTime(v['checked_in_at'])}${v['checked_out_at'] != null ? ' · Out ${fmtDateTime(v['checked_out_at'])}' : ''}',
                          style: TextStyle(fontSize: 12, color: mutedColor(context)),
                        ),
                        if (_actions(v).isNotEmpty) ...[const SizedBox(height: 10), Wrap(spacing: 8, children: _actions(v))],
                      ]),
                    ),
                  ).enter(i),
                ),
            ]),
          ),
        );
      },
    );
  }

  List<Widget> _actions(Map v) {
    final gate = AppState.I.isGate;
    final st = v['status'];
    return [
      if (!gate && st == 'expected') OutlinedButton(onPressed: () => showPass(v), child: const Text('Pass')),
      if (st == 'waiting' || (gate && st == 'expected')) FilledButton(onPressed: () => setStatus(v, 'inside'), child: Text(gate ? 'Check in' : 'Allow')),
      if (st == 'waiting' || st == 'expected') OutlinedButton(onPressed: () => setStatus(v, gate ? 'denied' : 'cancelled'), child: Text(gate ? 'Deny' : 'Cancel')),
      if (gate && st == 'inside') OutlinedButton(onPressed: () => setStatus(v, 'left'), child: const Text('Check out')),
    ];
  }
}
