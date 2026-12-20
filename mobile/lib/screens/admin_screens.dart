import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../data.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

/* ───────── Residents & team ───────── */
class MembersScreen extends StatefulWidget {
  const MembersScreen({super.key});
  @override
  State<MembersScreen> createState() => _MembersScreenState();
}

class _MembersScreenState extends State<MembersScreen> {
  bool pending = false;
  String q = '';

  Future<void> manage(Map m, List flats) async {
    final s = AppState.I;
    final roles = s.isAdmin ? ['admin', 'committee', 'resident', 'guard', 'staff'] : ['resident', 'guard', 'staff'];
    final f = await showFormSheet(context, title: m['full_name'], fields: [
      FieldDef('role', 'Role', type: 'select', options: opts(roles), required: true, initial: m['role']),
      FieldDef('flat_id', 'Flat', type: 'select', options: [for (final x in flats) (x['id'] as String, flatLabel(x))], initial: m['flat_id']),
      FieldDef('resident_type', 'Resident type', type: 'select', options: opts(['owner', 'tenant', 'family']), initial: m['resident_type']),
    ]);
    if (f == null || !mounted) return;
    await run(context, () => sb.from('memberships').update(f).eq('id', m['id']), ok: 'Updated');
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return Scaffold(
      appBar: AppBar(title: const Text('Residents & team')),
      body: LiveQuery<Map<String, dynamic>>(
        tables: const ['memberships'],
        fetch: () async => {
          'm': await sb.from('member_directory').select().eq('society_id', s.sid).order('full_name'),
          'f': s.isManager ? await sb.from('flats').select('id, number, blocks(name)').eq('society_id', s.sid).order('number') : [],
        },
        builder: (context, d, refresh) {
          final all = d['m'] as List;
          final rows = all
              .where((m) => m['status'] == (pending ? 'pending' : 'active'))
              .where((m) => q.isEmpty || '${m['full_name']} ${m['phone']} ${m['block_name']}-${m['flat_number']}'.toLowerCase().contains(q.toLowerCase()))
              .toList();
          return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 32), children: [
            if (s.isManager)
              SegmentedButton<bool>(
                segments: [
                  const ButtonSegment(value: false, label: Text('Members')),
                  ButtonSegment(value: true, label: Text('Requests (${all.where((m) => m['status'] == 'pending').length})')),
                ],
                selected: {pending},
                showSelectedIcon: false,
                onSelectionChanged: (v) => setState(() => pending = v.first),
              ),
            const SizedBox(height: 10),
            TextField(decoration: const InputDecoration(prefixIcon: Icon(Icons.search), hintText: 'Search name, phone, flat'), onChanged: (v) => setState(() => q = v)),
            const SizedBox(height: 10),
            if (rows.isEmpty) EmptyState(icon: Icons.people_outline, title: pending ? 'No pending requests' : 'No members found'),
            for (final (i, m) in rows.indexed)
              Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: Avatar(m['full_name']),
                  title: Text(m['full_name'], style: const TextStyle(fontWeight: FontWeight.w500)),
                  subtitle: Text([
                    if (m['flat_number'] != null) '${m['block_name'] != null ? '${m['block_name']}-' : ''}${m['flat_number']}',
                    if (m['flat_id'] != null) titleCase(m['resident_type']),
                    if (m['phone'] != null) m['phone'],
                  ].join(' · ')),
                  trailing: pending
                      ? Row(mainAxisSize: MainAxisSize.min, children: [
                          IconButton(
                            icon: const Icon(Icons.close, color: AppColors.red),
                            onPressed: () => run(context, () => sb.from('memberships').update({'status': 'rejected'}).eq('id', m['id']), ok: 'Rejected'),
                          ),
                          IconButton.filled(
                            icon: const Icon(Icons.check),
                            onPressed: () => run(context, () => sb.from('memberships').update({'status': 'active'}).eq('id', m['id']), ok: '${m['full_name']} approved'),
                          ),
                        ])
                      : Row(mainAxisSize: MainAxisSize.min, children: [
                          StatusBadge(m['role']),
                          if (m['phone'] != null) IconButton(icon: const Icon(Icons.call_outlined, size: 20), onPressed: () => launchUrl(Uri.parse('tel:${m['phone']}'))),
                        ]),
                  onTap: s.isManager && !pending ? () => manage(m, d['f'] as List) : null,
                ),
              ).enter(i),
          ]);
        },
      ),
    );
  }
}

/* ───────── Flats ───────── */
class FlatsScreen extends StatelessWidget {
  const FlatsScreen({super.key});

  Future<void> addBlock(BuildContext context) async {
    final f = await showFormSheet(context, title: 'Add a block', submit: 'Create flats', fields: [
      const FieldDef('block', 'Block name', required: true, hint: 'A'),
      const FieldDef('floors', 'Floors', type: 'number', required: true, initial: '4'),
      const FieldDef('per_floor', 'Flats per floor', type: 'number', required: true, initial: '4'),
      FieldDef('type', 'Default type', type: 'select', options: opts(['1BHK', '2BHK', '3BHK', '4BHK']), required: true, initial: '2BHK'),
    ]);
    if (f == null || !context.mounted) return;
    await run(
      context,
      () => sb.rpc('bulk_create_flats', params: {'p_society': AppState.I.sid, 'p_block': f['block'], 'p_floors': (f['floors'] as num).toInt(), 'p_per_floor': (f['per_floor'] as num).toInt(), 'p_type': f['type']}),
      ok: 'Block ${f['block']} created',
    );
  }

  Future<void> edit(BuildContext context, Map x) async {
    final f = await showFormSheet(context, title: 'Flat ${flatLabel(x)}', fields: [
      FieldDef('occupancy', 'Occupancy', type: 'select', options: opts(['owner_occupied', 'rented', 'vacant']), required: true, initial: x['occupancy']),
      FieldDef('owner_name', 'Owner name', initial: x['owner_name']),
      FieldDef('owner_phone', 'Owner phone', type: 'phone', initial: x['owner_phone']),
      FieldDef('type', 'Type', initial: x['type']),
      FieldDef('maintenance_override', 'Custom maintenance (₹, empty = default)', type: 'number', initial: x['maintenance_override']?.toString()),
    ]);
    if (f == null || !context.mounted) return;
    await run(context, () => sb.from('flats').update(f).eq('id', x['id']), ok: 'Saved');
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return Scaffold(
      appBar: AppBar(title: const Text('Flats'), actions: [if (s.isManager) IconButton(onPressed: () => addBlock(context), icon: const Icon(Icons.add_business_outlined))]),
      body: LiveQuery<List>(
        tables: const ['flats'],
        fetch: () async => await sb.from('flats').select('*, blocks(name)').eq('society_id', s.sid),
        builder: (context, rows, refresh) {
          final list = [...rows]..sort((a, b) {
              final c = ((a['blocks']?['name'] ?? '') as String).compareTo(b['blocks']?['name'] ?? '');
              return c != 0 ? c : (int.tryParse(a['number']) ?? 0).compareTo(int.tryParse(b['number']) ?? 0);
            });
          if (list.isEmpty) return const EmptyState(icon: Icons.apartment_outlined, title: 'No flats yet', text: 'Add a block to create all its flats at once.');
          return GridView.builder(
            padding: const EdgeInsets.all(16),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 3, mainAxisSpacing: 10, crossAxisSpacing: 10, childAspectRatio: 1.05),
            itemCount: list.length,
            itemBuilder: (context, i) {
              final x = list[i];
              final dot = x['occupancy'] == 'vacant' ? mutedColor(context) : x['occupancy'] == 'rented' ? AppColors.sky : AppColors.brand;
              return Card(
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  onTap: s.isManager ? () => edit(context, x) : null,
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Expanded(child: Text(flatLabel(x), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16))),
                        Container(width: 8, height: 8, decoration: BoxDecoration(color: dot, shape: BoxShape.circle)),
                      ]),
                      const Spacer(),
                      Text(x['owner_name'] ?? '—', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: mutedColor(context))),
                      Text('${x['type'] ?? ''} · Fl ${x['floor']}', style: TextStyle(fontSize: 11, color: mutedColor(context))),
                    ]),
                  ),
                ),
              ).enter(i);
            },
          );
        },
      ),
    );
  }
}

/* ───────── Expenses ───────── */
class ExpensesScreen extends StatelessWidget {
  const ExpensesScreen({super.key});

  Future<void> edit(BuildContext context, [Map? e]) async {
    final f = await showFormSheet(context, title: e == null ? 'Add expense' : 'Edit expense', fields: [
      FieldDef('title', 'Title', required: true, initial: e?['title']),
      FieldDef('amount', 'Amount (₹)', type: 'number', required: true, initial: e?['amount']?.toString()),
      FieldDef('category', 'Category', type: 'select', required: true, initial: e?['category'] ?? 'other',
          options: opts(['electricity', 'water', 'security', 'cleaning', 'repairs', 'lift_maintenance', 'gardening', 'staff_salary', 'events', 'other'])),
      FieldDef('vendor', 'Vendor', initial: e?['vendor']),
      FieldDef('spent_on', 'Date', type: 'date', required: true, initial: e?['spent_on'] ?? DateTime.now().toIso8601String().substring(0, 10)),
      FieldDef('notes', 'Notes', type: 'multiline', initial: e?['notes']),
    ]);
    if (f == null || !context.mounted) return;
    await run(context, () => e == null ? sb.from('expenses').insert({...f, 'society_id': AppState.I.sid}) : sb.from('expenses').update(f).eq('id', e['id']), ok: 'Saved');
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return Scaffold(
      appBar: AppBar(title: const Text('Expenses')),
      floatingActionButton: s.isManager ? FloatingActionButton(onPressed: () => edit(context), child: const Icon(Icons.add)) : null,
      body: LiveQuery<List>(
        tables: const ['expenses'],
        fetch: () async => await sb.from('expenses').select().eq('society_id', s.sid).order('spent_on', ascending: false).limit(300),
        builder: (context, rows, refresh) {
          final total = rows.fold<num>(0, (a, e) => a + num.parse('${e['amount']}'));
          return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 100), children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(18),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Total recorded', style: TextStyle(color: mutedColor(context), fontSize: 12)),
                  CountUpText(total, prefix: '₹', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w700)),
                  Text('Visible to all members for transparency', style: TextStyle(color: mutedColor(context), fontSize: 12)),
                ]),
              ),
            ),
            const SizedBox(height: 10),
            if (rows.isEmpty) const EmptyState(icon: Icons.account_balance_wallet_outlined, title: 'No expenses yet'),
            for (final (i, e) in rows.indexed)
              Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(e['title'], style: const TextStyle(fontWeight: FontWeight.w500)),
                  subtitle: Text('${titleCase(e['category'])} · ${fmtDate(e['spent_on'])}${e['vendor'] != null ? ' · ${e['vendor']}' : ''}'),
                  trailing: Text(money(e['amount']), style: const TextStyle(fontWeight: FontWeight.w600)),
                  onTap: s.isManager ? () => edit(context, e) : null,
                ),
              ).enter(i),
          ]);
        },
      ),
    );
  }
}

/* ───────── Staff ───────── */
class StaffScreen extends StatelessWidget {
  const StaffScreen({super.key});

  Future<void> edit(BuildContext context, [Map? x]) async {
    final f = await showFormSheet(context, title: x == null ? 'Add staff' : 'Edit staff', fields: [
      FieldDef('name', 'Name', required: true, initial: x?['name']),
      FieldDef('role', 'Role', type: 'select', required: true, initial: x?['role'] ?? 'security',
          options: opts(['security', 'housekeeping', 'plumber', 'electrician', 'gardener', 'lift_operator', 'manager', 'driver', 'other'])),
      FieldDef('phone', 'Phone', type: 'phone', initial: x?['phone']),
      FieldDef('shift', 'Shift', initial: x?['shift']),
      FieldDef('salary', 'Monthly salary (₹)', type: 'number', initial: x?['salary']?.toString()),
      FieldDef('active', 'Active', type: 'bool', initial: '${x?['active'] ?? true}'),
    ]);
    if (f == null || !context.mounted) return;
    await run(context, () => x == null ? sb.from('staff').insert({...f, 'society_id': AppState.I.sid}) : sb.from('staff').update(f).eq('id', x['id']), ok: 'Saved');
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return Scaffold(
      appBar: AppBar(title: const Text('Staff')),
      floatingActionButton: s.isManager ? FloatingActionButton(onPressed: () => edit(context), child: const Icon(Icons.add)) : null,
      body: LiveQuery<List>(
        tables: const [],
        fetch: () async => await sb.from('staff').select().eq('society_id', s.sid).order('name'),
        builder: (context, rows, refresh) => RefreshIndicator(
          onRefresh: refresh,
          child: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 100), children: [
            if (rows.isEmpty) const EmptyState(icon: Icons.badge_outlined, title: 'No staff added'),
            for (final (i, x) in rows.indexed)
              Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: Avatar(x['name']),
                  title: Text(x['name']),
                  subtitle: Text('${titleCase(x['role'])}${x['shift'] != null ? ' · ${x['shift']}' : ''}${x['active'] == true ? '' : ' · inactive'}'),
                  trailing: x['phone'] != null ? IconButton(icon: const Icon(Icons.call_outlined), onPressed: () => launchUrl(Uri.parse('tel:${x['phone']}'))) : null,
                  onTap: s.isManager ? () async {
                    await edit(context, x);
                    refresh();
                  } : null,
                ),
              ).enter(i),
          ]),
        ),
      ),
    );
  }
}
