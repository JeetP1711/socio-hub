import 'package:flutter/material.dart';
import '../data.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

const _cats = ['plumbing', 'electrical', 'lift', 'cleaning', 'security', 'water', 'parking', 'noise', 'other'];
const _active = ['open', 'assigned', 'in_progress'];

class ComplaintsScreen extends StatefulWidget {
  const ComplaintsScreen({super.key});
  @override
  State<ComplaintsScreen> createState() => _ComplaintsScreenState();
}

class _ComplaintsScreenState extends State<ComplaintsScreen> {
  bool showActive = true;

  Future<void> create() async {
    final s = AppState.I;
    final flats = await sb.from('flats').select('id, number, blocks(name)').eq('society_id', s.sid).order('number');
    if (!mounted) return;
    final f = await showFormSheet(context, title: 'New complaint', submit: 'Submit', fields: [
      const FieldDef('title', "What's wrong?", required: true),
      const FieldDef('description', 'Details', type: 'multiline'),
      FieldDef('category', 'Category', type: 'select', options: opts(_cats), required: true, initial: 'other'),
      FieldDef('priority', 'Priority', type: 'select', options: opts(['low', 'medium', 'high', 'critical']), required: true, initial: 'medium'),
      FieldDef('flat_id', 'Flat (empty = common area)', type: 'select', options: [for (final x in flats) (x['id'] as String, flatLabel(x))], initial: s.current!.flatId),
    ]);
    if (f == null || !mounted) return;
    await run(context, () => sb.from('complaints').insert({...f, 'society_id': s.sid, 'raised_by': s.session!.user.id}), ok: 'Complaint raised');
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return Scaffold(
      appBar: AppBar(title: const Text('Helpdesk')),
      floatingActionButton: FloatingActionButton.extended(onPressed: create, icon: const Icon(Icons.add), label: const Text('New complaint')),
      body: LiveQuery<List>(
        tables: const ['complaints'],
        fetch: () async => await sb.from('complaints').select('*, flats(number, blocks(name))').eq('society_id', s.sid).order('created_at', ascending: false).limit(300),
        builder: (context, all, refresh) {
          final rows = all.where((c) => _active.contains(c['status']) == showActive).toList();
          return RefreshIndicator(
            onRefresh: refresh,
            child: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 100), children: [
              SegmentedButton<bool>(
                segments: [
                  ButtonSegment(value: true, label: Text('Active (${all.where((c) => _active.contains(c['status'])).length})')),
                  const ButtonSegment(value: false, label: Text('Resolved')),
                ],
                selected: {showActive},
                showSelectedIcon: false,
                onSelectionChanged: (v) => setState(() => showActive = v.first),
              ),
              const SizedBox(height: 12),
              if (rows.isEmpty) const Card(child: EmptyState(icon: Icons.build_outlined, title: 'Nothing here', text: 'Leaks, lifts, lights or noise: raise it and track it to closure.')),
              for (final (i, c) in rows.indexed)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ComplaintDetail(id: c['id']))),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Row(children: [Expanded(child: Text(c['title'], style: const TextStyle(fontWeight: FontWeight.w600))), StatusBadge(c['status'])]),
                          if ((c['description'] ?? '').toString().isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(c['description'], maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(color: mutedColor(context), fontSize: 13)),
                          ],
                          const SizedBox(height: 10),
                          Wrap(spacing: 6, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
                            StatusBadge(c['priority']),
                            StatusBadge(c['category'], color: mutedColor(context)),
                            Text('${flatLabel(c['flats'])} · ${ago(c['created_at'])}', style: TextStyle(fontSize: 12, color: mutedColor(context))),
                          ]),
                        ]),
                      ),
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

class ComplaintDetail extends StatefulWidget {
  final String id;
  const ComplaintDetail({super.key, required this.id});
  @override
  State<ComplaintDetail> createState() => _ComplaintDetailState();
}

class _ComplaintDetailState extends State<ComplaintDetail> {
  final msg = TextEditingController();

  Future<void> patch(Map<String, dynamic> p) => run(context, () => sb.from('complaints').update(p).eq('id', widget.id));

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return LiveQuery<Map<String, dynamic>>(
      tables: const ['complaints', 'complaint_comments'],
      fetch: () async {
        final c = await sb.from('complaints').select('*, flats(number, blocks(name))').eq('id', widget.id).single();
        final m = await sb.from('complaint_comments').select('*, profiles:author_id(full_name)').eq('complaint_id', widget.id).order('created_at');
        return {'c': c, 'm': m};
      },
      builder: (context, d, refresh) {
        final c = d['c'] as Map<String, dynamic>;
        final comments = d['m'] as List;
        final mine = c['raised_by'] == s.session!.user.id;
        final done = ['resolved', 'closed'].contains(c['status']);
        return Scaffold(
          appBar: AppBar(title: const Text('Complaint')),
          body: Column(children: [
            Expanded(
              child: ListView(padding: const EdgeInsets.all(16), children: [
                Text(c['title'], style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w600)),
                const SizedBox(height: 10),
                Wrap(spacing: 6, runSpacing: 6, children: [StatusBadge(c['status']), StatusBadge(c['priority']), StatusBadge(c['category'], color: mutedColor(context))]),
                const SizedBox(height: 8),
                Text('${flatLabel(c['flats'])} · ${ago(c['created_at'])}${c['assigned_to'] != null ? ' · ${c['assigned_to']}' : ''}', style: TextStyle(color: mutedColor(context), fontSize: 12)),
                if ((c['description'] ?? '').toString().isNotEmpty) ...[const SizedBox(height: 14), Text(c['description'])],
                if (s.isTeam) ...[
                  const SizedBox(height: 16),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(children: [
                        DropdownButtonFormField<String>(
                          initialValue: c['status'],
                          decoration: const InputDecoration(labelText: 'Status'),
                          items: [for (final v in ['open', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected']) DropdownMenuItem(value: v, child: Text(titleCase(v)))],
                          onChanged: (v) => patch({'status': v}),
                        ),
                        const SizedBox(height: 10),
                        TextFormField(
                          initialValue: c['assigned_to'],
                          decoration: const InputDecoration(labelText: 'Assigned to'),
                          onFieldSubmitted: (v) => patch({'assigned_to': v.isEmpty ? null : v, if (c['status'] == 'open') 'status': 'assigned'}),
                        ),
                      ]),
                    ),
                  ),
                ],
                if (mine && done) ...[
                  const SizedBox(height: 12),
                  Row(children: [
                    Text('Rate the fix', style: TextStyle(color: mutedColor(context))),
                    for (var n = 1; n <= 5; n++)
                      IconButton(
                        onPressed: () => patch({'rating': n, 'status': 'closed'}),
                        icon: Icon((c['rating'] ?? 0) >= n ? Icons.star_rounded : Icons.star_outline_rounded, color: AppColors.amber),
                      ),
                  ]),
                ],
                if (mine && !s.isTeam && !done) ...[
                  const SizedBox(height: 12),
                  OutlinedButton(onPressed: () => patch({'status': 'closed'}), child: const Text('Mark as solved')),
                ],
                const SectionTitle('Updates'),
                if (comments.isEmpty) Text('No updates yet.', style: TextStyle(color: mutedColor(context))),
                for (final m in comments)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Avatar(m['profiles']?['full_name'], size: 30),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(color: isDark(context) ? AppColors.ink850 : const Color(0xFFF1F1F3), borderRadius: BorderRadius.circular(16)),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text('${m['profiles']?['full_name'] ?? 'Member'} · ${ago(m['created_at'])}', style: TextStyle(fontSize: 11, color: mutedColor(context))),
                            const SizedBox(height: 2),
                            Text(m['body']),
                          ]),
                        ),
                      ),
                    ]),
                  ),
              ]),
            ),
            SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 6, 12, 10),
                child: Row(children: [
                  Expanded(child: TextField(controller: msg, decoration: const InputDecoration(hintText: 'Write an update…'))),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    onPressed: () async {
                      if (msg.text.trim().isEmpty) return;
                      final ok = await run(context, () => sb.from('complaint_comments').insert({'complaint_id': widget.id, 'society_id': s.sid, 'body': msg.text.trim()}));
                      if (ok) {
                        msg.clear();
                        refresh();
                      }
                    },
                    icon: const Icon(Icons.send),
                  ),
                ]),
              ),
            ),
          ]),
        );
      },
    );
  }
}
