import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';
import '../data.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

class BillsScreen extends StatefulWidget {
  const BillsScreen({super.key});
  @override
  State<BillsScreen> createState() => _BillsScreenState();
}

class _BillsScreenState extends State<BillsScreen> {
  DateTime month = DateTime(DateTime.now().year, DateTime.now().month);
  String filter = 'all';

  String get period => DateFormat('yyyy-MM-01').format(month);
  num due(Map b) => num.parse('${b['amount']}') + num.parse('${b['late_fee']}') - num.parse('${b['paid_amount']}');

  Future<void> generate() async {
    final s = AppState.I;
    try {
      final n = await sb.rpc('generate_bills', params: {'p_society': s.sid, 'p_period': period});
      if (mounted) toast(context, n == 0 ? 'Bills already exist for this month' : 'Generated $n bills');
    } catch (e) {
      if (mounted) toast(context, errText(e), error: true);
    }
  }

  Future<void> record(Map b) async {
    final f = await showFormSheet(context, title: 'Record payment · ${flatLabel(b['flats'])}', submit: 'Save payment', fields: [
      FieldDef('amount', 'Amount (₹)', type: 'number', required: true, initial: due(b).toString()),
      FieldDef('method', 'Method', type: 'select', options: opts(['upi', 'cash', 'cheque', 'bank_transfer', 'card', 'other']), required: true, initial: 'upi'),
      const FieldDef('reference', 'Reference / UTR / cheque no.'),
    ]);
    if (f == null || !mounted) return;
    await run(context, () => sb.from('payments').insert({'society_id': AppState.I.sid, 'bill_id': b['id'], 'flat_id': b['flat_id'], ...f}), ok: 'Payment recorded');
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    final upi = s.current!.society['upi_id'] as String?;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Maintenance'),
        actions: [if (s.isManager) IconButton(tooltip: 'Apply late fees', icon: const Icon(Icons.timer_outlined), onPressed: () => run(context, () => sb.rpc('apply_late_fees', params: {'p_society': s.sid}), ok: 'Late fees applied'))],
      ),
      floatingActionButton: s.isManager
          ? FloatingActionButton.extended(onPressed: generate, icon: const Icon(Icons.add), label: Text('Generate ${DateFormat('MMM').format(month)} bills'))
          : null,
      body: LiveQuery<List>(
        tables: const ['maintenance_bills', 'payments'],
        cacheKey: '$period$filter',
        fetch: () async {
          var q = sb.from('maintenance_bills').select('*, flats(number, owner_name, blocks(name))').eq('society_id', s.sid);
          if (s.isManager) q = q.eq('period', period);
          if (filter != 'all') q = q.eq('status', filter);
          return await q.order('period', ascending: false).limit(500);
        },
        builder: (context, bills, refresh) {
          final total = bills.fold<num>(0, (a, b) => a + due(b).clamp(0, double.infinity));
          final list = [...bills]..sort((a, b) => flatLabel(a['flats']).compareTo(flatLabel(b['flats'])));
          return RefreshIndicator(
            onRefresh: refresh,
            child: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 100), children: [
              if (s.isManager)
                Row(children: [
                  IconButton(onPressed: () => setState(() => month = DateTime(month.year, month.month - 1)), icon: const Icon(Icons.chevron_left)),
                  Expanded(child: Text(DateFormat('MMMM yyyy').format(month), textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w600))),
                  IconButton(onPressed: () => setState(() => month = DateTime(month.year, month.month + 1)), icon: const Icon(Icons.chevron_right)),
                ]),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(children: [
                  for (final f in ['all', 'pending', 'overdue', 'partial', 'paid'])
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(label: Text(titleCase(f)), selected: filter == f, onSelected: (_) => setState(() => filter = f)),
                    ),
                ]),
              ),
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Row(children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Outstanding', style: TextStyle(color: mutedColor(context), fontSize: 12)),
                        CountUpText(total, prefix: '₹', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w700, color: total > 0 ? AppColors.red : null)),
                      ]),
                    ),
                    if (!s.isManager && upi != null && total > 0)
                      FilledButton.icon(
                        icon: const Icon(Icons.qr_code_2),
                        label: const Text('Pay with UPI'),
                        onPressed: () => launchUrl(
                          Uri.parse('upi://pay?pa=${Uri.encodeComponent(upi)}&pn=${Uri.encodeComponent(s.current!.societyName)}&am=$total&cu=INR&tn=Maintenance'),
                          mode: LaunchMode.externalApplication,
                        ),
                      ),
                  ]),
                ),
              ),
              const SizedBox(height: 12),
              if (list.isEmpty)
                Card(child: EmptyState(icon: Icons.receipt_long_outlined, title: 'No bills', text: s.isManager ? 'Tap Generate to bill every occupied flat.' : null)),
              for (final (i, b) in list.indexed)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    child: ListTile(
                      title: Text(s.isManager ? flatLabel(b['flats']) : fmtDate(b['period'], 'MMMM yyyy'), style: const TextStyle(fontWeight: FontWeight.w600)),
                      subtitle: Text(s.isManager
                          ? '${b['flats']?['owner_name'] ?? '—'} · due ${fmtDate(b['due_date'], 'd MMM')}'
                          : '${b['invoice_no']} · due ${fmtDate(b['due_date'], 'd MMM')}'),
                      trailing: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.end, children: [
                        Text(money(num.parse('${b['amount']}') + num.parse('${b['late_fee']}')), style: const TextStyle(fontWeight: FontWeight.w600)),
                        const SizedBox(height: 4),
                        StatusBadge(b['status']),
                      ]),
                      onTap: s.isManager && due(b) > 0 ? () => record(b) : null,
                    ),
                  ).enter(i),
                ),
            ]),
          );
        },
      ),
    );
  }
}
