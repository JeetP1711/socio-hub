import 'package:flutter/material.dart';
import '../data.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

/* ───────── Notices ───────── */
class NoticesScreen extends StatelessWidget {
  const NoticesScreen({super.key});

  Future<void> edit(BuildContext context, [Map? n]) async {
    final f = await showFormSheet(context, title: n == null ? 'New notice' : 'Edit notice', submit: 'Publish', fields: [
      FieldDef('title', 'Title', required: true, initial: n?['title']),
      FieldDef('body', 'Message', type: 'multiline', required: true, initial: n?['body']),
      FieldDef('category', 'Category', type: 'select', options: opts(['general', 'maintenance', 'meeting', 'event', 'emergency', 'billing', 'rules']), required: true, initial: n?['category'] ?? 'general'),
      FieldDef('pinned', 'Pin to top', type: 'bool', initial: '${n?['pinned'] ?? false}'),
    ]);
    if (f == null || !context.mounted) return;
    await run(context, () => n == null ? sb.from('notices').insert({...f, 'society_id': AppState.I.sid}) : sb.from('notices').update(f).eq('id', n['id']), ok: 'Notice published');
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return Scaffold(
      appBar: AppBar(title: const Text('Notice board')),
      floatingActionButton: s.isManager ? FloatingActionButton.extended(onPressed: () => edit(context), icon: const Icon(Icons.campaign), label: const Text('New notice')) : null,
      body: LiveQuery<List>(
        tables: const ['notices'],
        fetch: () async => await sb.from('notices').select().eq('society_id', s.sid).order('pinned', ascending: false).order('created_at', ascending: false),
        builder: (context, rows, refresh) => RefreshIndicator(
          onRefresh: refresh,
          child: rows.isEmpty
              ? ListView(children: const [EmptyState(icon: Icons.campaign_outlined, title: 'No notices yet')])
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 100),
                  itemCount: rows.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, i) {
                    final n = rows[i];
                    return Card(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(20),
                        side: BorderSide(color: n['pinned'] == true ? AppColors.brand.withValues(alpha: .5) : (isDark(context) ? AppColors.line : const Color(0x14000000))),
                      ),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(20),
                        onTap: s.isManager ? () => edit(context, n) : null,
                        onLongPress: s.isManager
                            ? () async {
                                if (await confirmDialog(context, 'Delete this notice?')) run(context, () => sb.from('notices').delete().eq('id', n['id']), ok: 'Deleted');
                              }
                            : null,
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Row(children: [
                              if (n['pinned'] == true) const Padding(padding: EdgeInsets.only(right: 6), child: Icon(Icons.push_pin, size: 14, color: AppColors.brand)),
                              StatusBadge(n['category'], color: n['category'] == 'emergency' ? AppColors.red : n['category'] == 'event' ? AppColors.violet : null),
                              const Spacer(),
                              Text(ago(n['created_at']), style: TextStyle(fontSize: 11, color: mutedColor(context))),
                            ]),
                            const SizedBox(height: 10),
                            Text(n['title'], style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
                            const SizedBox(height: 6),
                            Text(n['body'] ?? '', style: TextStyle(color: mutedColor(context), height: 1.45)),
                          ]),
                        ),
                      ),
                    ).enter(i);
                  },
                ),
        ),
      ),
    );
  }
}

/* ───────── Amenities ───────── */
class AmenitiesScreen extends StatelessWidget {
  const AmenitiesScreen({super.key});

  Future<void> book(BuildContext context, Map a) async {
    final f = await showFormSheet(context, title: 'Book ${a['name']}', submit: 'Confirm booking', fields: const [
      FieldDef('date', 'Date', type: 'date', required: true),
      FieldDef('start', 'From', type: 'time', required: true),
      FieldDef('end', 'To', type: 'time', required: true),
      FieldDef('note', 'Note'),
    ]);
    if (f == null || !context.mounted) return;
    final start = DateTime.parse('${f['date']}T${f['start']}:00');
    final end = DateTime.parse('${f['date']}T${f['end']}:00');
    if (!end.isAfter(start)) return toast(context, 'End time must be after start', error: true);
    final s = AppState.I;
    await run(
      context,
      () => sb.from('amenity_bookings').insert({
        'society_id': s.sid, 'amenity_id': a['id'], 'flat_id': s.current!.flatId, 'booked_by': s.session!.user.id, 'note': f['note'],
        'starts_at': start.toUtc().toIso8601String(), 'ends_at': end.toUtc().toIso8601String(),
      }),
      ok: 'Booked',
    );
  }

  Future<void> editAmenity(BuildContext context, [Map? a]) async {
    final f = await showFormSheet(context, title: a == null ? 'Add amenity' : 'Edit amenity', fields: [
      FieldDef('name', 'Name', required: true, initial: a?['name']),
      FieldDef('description', 'Description', type: 'multiline', initial: a?['description']),
      FieldDef('open_time', 'Opens', type: 'time', initial: (a?['open_time'] as String?)?.substring(0, 5) ?? '06:00'),
      FieldDef('close_time', 'Closes', type: 'time', initial: (a?['close_time'] as String?)?.substring(0, 5) ?? '22:00'),
      FieldDef('capacity', 'Capacity', type: 'number', initial: a?['capacity']?.toString()),
      FieldDef('fee_per_hour', 'Fee per hour (₹)', type: 'number', initial: '${a?['fee_per_hour'] ?? 0}'),
      FieldDef('active', 'Open for booking', type: 'bool', initial: '${a?['active'] ?? true}'),
    ]);
    if (f == null || !context.mounted) return;
    f['fee_per_hour'] ??= 0;
    await run(context, () => a == null ? sb.from('amenities').insert({...f, 'society_id': AppState.I.sid}) : sb.from('amenities').update(f).eq('id', a['id']), ok: 'Saved');
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return Scaffold(
      appBar: AppBar(title: const Text('Amenities'), actions: [if (s.isManager) IconButton(onPressed: () => editAmenity(context), icon: const Icon(Icons.add))]),
      body: LiveQuery<Map<String, dynamic>>(
        tables: const ['amenity_bookings'],
        fetch: () async => {
          'a': await sb.from('amenities').select().eq('society_id', s.sid).order('name'),
          'b': await sb
              .from('amenity_bookings')
              .select('*, amenities(name), profiles:booked_by(full_name)')
              .eq('society_id', s.sid)
              .eq('status', 'confirmed')
              .gte('ends_at', DateTime.now().toUtc().toIso8601String())
              .order('starts_at'),
        },
        builder: (context, d, refresh) {
          final amenities = d['a'] as List, bookings = d['b'] as List;
          return RefreshIndicator(
            onRefresh: refresh,
            child: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 32), children: [
              if (amenities.isEmpty) const Card(child: EmptyState(icon: Icons.event_available_outlined, title: 'No amenities yet')),
              for (final (i, a) in amenities.indexed)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [
                          Expanded(child: Text(a['name'], style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16))),
                          if (s.isManager) IconButton(visualDensity: VisualDensity.compact, onPressed: () => editAmenity(context, a), icon: const Icon(Icons.edit_outlined, size: 18)),
                        ]),
                        if (a['description'] != null) Text(a['description'], style: TextStyle(color: mutedColor(context), fontSize: 13)),
                        const SizedBox(height: 10),
                        Row(children: [
                          Icon(Icons.schedule, size: 14, color: mutedColor(context)),
                          const SizedBox(width: 4),
                          Text('${(a['open_time'] as String).substring(0, 5)}–${(a['close_time'] as String).substring(0, 5)}', style: TextStyle(fontSize: 12, color: mutedColor(context))),
                          const SizedBox(width: 12),
                          Text(num.parse('${a['fee_per_hour']}') > 0 ? '${money(a['fee_per_hour'])}/hr' : 'Free', style: TextStyle(fontSize: 12, color: mutedColor(context))),
                          const Spacer(),
                          FilledButton(
                            style: FilledButton.styleFrom(minimumSize: const Size(0, 38)),
                            onPressed: a['active'] == true ? () => book(context, a) : null,
                            child: Text(a['active'] == true ? 'Book' : 'Closed'),
                          ),
                        ]),
                      ]),
                    ),
                  ).enter(i),
                ),
              const SectionTitle('Upcoming bookings'),
              if (bookings.isEmpty) Text('No upcoming bookings', style: TextStyle(color: mutedColor(context))),
              for (final b in bookings)
                Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text(b['amenities']?['name'] ?? ''),
                    subtitle: Text('${fmtDateTime(b['starts_at'])} – ${fmtDate(b['ends_at'], 'h:mm a')} · ${b['profiles']?['full_name'] ?? ''}'),
                    trailing: (b['booked_by'] == s.session!.user.id || s.isManager)
                        ? TextButton(onPressed: () => run(context, () => sb.from('amenity_bookings').update({'status': 'cancelled'}).eq('id', b['id']), ok: 'Cancelled'), child: const Text('Cancel'))
                        : null,
                  ),
                ),
            ]),
          );
        },
      ),
    );
  }
}

/* ───────── Polls ───────── */
class PollsScreen extends StatelessWidget {
  const PollsScreen({super.key});

  Future<void> create(BuildContext context) async {
    final f = await showFormSheet(context, title: 'New poll', submit: 'Publish', fields: const [
      FieldDef('question', 'Question', required: true),
      FieldDef('description', 'Details', type: 'multiline'),
      FieldDef('options', 'Options (comma separated)', required: true, initial: 'Yes, No'),
      FieldDef('closes_at', 'Closes at (optional)', type: 'datetime'),
    ]);
    if (f == null || !context.mounted) return;
    final options = (f.remove('options') as String).split(',').map((e) => e.trim()).where((e) => e.isNotEmpty).toList();
    await run(context, () async {
      final p = await sb.from('polls').insert({...f, 'society_id': AppState.I.sid}).select('id').single();
      await sb.from('poll_options').insert([for (final (i, o) in options.indexed) {'poll_id': p['id'], 'label': o, 'position': i}]);
    }, ok: 'Poll published');
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return Scaffold(
      appBar: AppBar(title: const Text('Polls')),
      floatingActionButton: s.isManager ? FloatingActionButton.extended(onPressed: () => create(context), icon: const Icon(Icons.how_to_vote), label: const Text('New poll')) : null,
      body: LiveQuery<Map<String, dynamic>>(
        tables: const ['poll_votes'],
        fetch: () async {
          final polls = await sb.from('polls').select().eq('society_id', s.sid).order('created_at', ascending: false);
          final ids = [for (final p in polls) p['id']];
          if (ids.isEmpty) return {'p': polls, 'r': [], 'mine': {}};
          final r = await sb.from('poll_results').select().inFilter('poll_id', ids).order('position');
          final mine = await sb.from('poll_votes').select('poll_id, option_id').inFilter('poll_id', ids).eq('user_id', s.session!.user.id);
          return {'p': polls, 'r': r, 'mine': {for (final v in mine) v['poll_id']: v['option_id']}};
        },
        builder: (context, d, refresh) {
          final polls = d['p'] as List, results = d['r'] as List, mine = d['mine'] as Map;
          if (polls.isEmpty) return const EmptyState(icon: Icons.how_to_vote_outlined, title: 'No polls yet');
          return RefreshIndicator(
            onRefresh: refresh,
            child: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 100), children: [
              for (final (i, p) in polls.indexed)
                Builder(builder: (context) {
                  final opts = results.where((r) => r['poll_id'] == p['id']).toList();
                  final total = opts.fold<num>(0, (a, o) => a + (o['votes'] as num));
                  final closed = p['closes_at'] != null && DateTime.parse(p['closes_at']).isBefore(DateTime.now());
                  final voted = mine[p['id']];
                  return Card(
                    margin: const EdgeInsets.only(bottom: 12),
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [Expanded(child: Text(p['question'], style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16))), StatusBadge(closed ? 'closed' : 'open')]),
                        if (p['description'] != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text(p['description'], style: TextStyle(color: mutedColor(context), fontSize: 13))),
                        const SizedBox(height: 12),
                        for (final o in opts)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: _PollOption(
                              label: o['label'],
                              pct: total == 0 ? 0 : (o['votes'] as num) / total,
                              showResult: voted != null || closed,
                              chosen: voted == o['option_id'],
                              onTap: voted != null || closed
                                  ? null
                                  : () => run(context, () => sb.from('poll_votes').insert({'poll_id': p['id'], 'option_id': o['option_id']}), ok: 'Vote recorded'),
                            ),
                          ),
                        Text('$total ${total == 1 ? 'vote' : 'votes'} · ${ago(p['created_at'])}', style: TextStyle(fontSize: 12, color: mutedColor(context))),
                      ]),
                    ),
                  ).enter(i);
                }),
            ]),
          );
        },
      ),
    );
  }
}

class _PollOption extends StatelessWidget {
  final String label;
  final double pct;
  final bool showResult, chosen;
  final VoidCallback? onTap;
  const _PollOption({required this.label, required this.pct, required this.showResult, required this.chosen, this.onTap});
  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          height: 46,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: chosen ? AppColors.brand : (isDark(context) ? const Color(0x1FFFFFFF) : const Color(0x1F000000))),
          ),
          child: Stack(children: [
            if (showResult)
              TweenAnimationBuilder<double>(
                tween: Tween(begin: 0, end: pct),
                duration: const Duration(milliseconds: 900),
                curve: Curves.easeOutCubic,
                builder: (_, v, __) => FractionallySizedBox(
                  widthFactor: v,
                  child: Container(decoration: BoxDecoration(color: AppColors.brand.withValues(alpha: .16), borderRadius: BorderRadius.circular(13))),
                ),
              ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14),
              child: Row(children: [
                if (chosen) const Padding(padding: EdgeInsets.only(right: 6), child: Icon(Icons.check_circle, size: 16, color: AppColors.brand)),
                Expanded(child: Text(label)),
                if (showResult) Text('${(pct * 100).round()}%', style: TextStyle(color: mutedColor(context))),
              ]),
            ),
          ]),
        ),
      );
}
