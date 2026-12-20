import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../data.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';

class OnboardingScreen extends StatefulWidget {
  final bool adding;
  const OnboardingScreen({super.key, this.adding = false});
  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final code = TextEditingController();
  Map<String, dynamic>? preview;
  bool busy = false;

  Future<void> create() async {
    final f = await showFormSheet(context, title: 'Create a society', submit: 'Create', fields: const [
      FieldDef('name', 'Society name', required: true),
      FieldDef('address', 'Address'),
      FieldDef('city', 'City'),
      FieldDef('state', 'State'),
      FieldDef('pincode', 'Pincode', type: 'number'),
      FieldDef('maintenance', 'Monthly maintenance per flat (₹)', type: 'number', initial: '2500'),
      FieldDef('due_day', 'Due day of month', type: 'number', initial: '10'),
      FieldDef('late_fee', 'Late fee (₹)', type: 'number', initial: '100'),
    ]);
    if (f == null || !mounted) return;
    try {
      final id = await sb.rpc('create_society', params: {
        'p_name': f['name'], 'p_address': f['address'], 'p_city': f['city'], 'p_state': f['state'], 'p_pincode': f['pincode']?.toString(),
        'p_default_maintenance': f['maintenance'] ?? 0, 'p_due_day': (f['due_day'] ?? 10).toInt(), 'p_late_fee': f['late_fee'] ?? 0,
      });
      await AppState.I.select(id as String);
      await AppState.I.reload();
      if (widget.adding && mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) toast(context, errText(e), error: true);
    }
  }

  Future<void> lookup() async {
    setState(() => busy = true);
    try {
      final r = await sb.rpc('preview_society', params: {'p_code': code.text.trim()});
      if (r == null) throw Exception();
      setState(() => preview = Map<String, dynamic>.from(r));
    } catch (_) {
      if (mounted) toast(context, 'No society found for that code', error: true);
    }
    if (mounted) setState(() => busy = false);
  }

  Future<void> join() async {
    final flats = (preview!['flats'] as List).map((f) => (f['id'] as String, f['label'] as String)).toList();
    final f = await showFormSheet(context, title: 'Join ${preview!['name']}', submit: 'Request to join', fields: [
      FieldDef('flat_id', 'Your flat (leave empty if guard / staff)', type: 'select', options: flats),
      FieldDef('resident_type', 'You are', type: 'select', options: opts(['owner', 'tenant', 'family']), required: true, initial: 'owner'),
    ]);
    if (f == null || !mounted) return;
    final ok = await run(context, () => sb.rpc('join_society', params: {'p_code': code.text.trim(), 'p_flat_id': f['flat_id'], 'p_resident_type': f['resident_type']}),
        ok: 'Request sent. The admin will approve you.');
    if (ok) {
      setState(() => preview = null);
      await AppState.I.reload();
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Get started'),
        actions: [if (!widget.adding) TextButton(onPressed: s.signOut, child: const Text('Sign out'))],
      ),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        Text('Hi ${(s.profile?['full_name'] ?? '').toString().split(' ').first}, start a new society or join yours.',
            style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
        if (s.pending.isNotEmpty) ...[
          const SizedBox(height: 16),
          Card(
            child: ListTile(
              leading: const Icon(Icons.schedule, color: AppColors.amber),
              title: Text('Waiting for approval from ${s.pending.map((p) => p.societyName).join(', ')}'),
              subtitle: const Text('This screen updates by itself once you are approved.'),
            ),
          ),
        ],
        const SizedBox(height: 20),
        _Option(icon: Icons.apartment_rounded, title: 'Create a society', text: 'For committee members. You become the admin.', onTap: create).enter(0),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              const Row(children: [Icon(Icons.key_rounded, color: AppColors.brand), SizedBox(width: 10), Text('Join with invite code', style: TextStyle(fontWeight: FontWeight.w600))]),
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: TextField(
                    controller: code,
                    textCapitalization: TextCapitalization.characters,
                    style: const TextStyle(letterSpacing: 4, fontWeight: FontWeight.w600),
                    decoration: const InputDecoration(hintText: 'A1B2C3D4'),
                  ),
                ),
                const SizedBox(width: 10),
                FilledButton(onPressed: busy ? null : lookup, child: const Text('Find')),
              ]),
              if (preview != null) ...[
                const SizedBox(height: 14),
                Text('${preview!['name']}${preview!['city'] != null ? ', ${preview!['city']}' : ''}', style: const TextStyle(fontWeight: FontWeight.w600)),
                const SizedBox(height: 10),
                FilledButton(onPressed: join, child: const Text('Continue')),
              ],
            ]),
          ),
        ).enter(1),
      ]),
    );
  }
}

class _Option extends StatelessWidget {
  final IconData icon;
  final String title, text;
  final VoidCallback onTap;
  const _Option({required this.icon, required this.title, required this.text, required this.onTap});
  @override
  Widget build(BuildContext context) => Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Row(children: [
              Icon(icon, color: AppColors.brand),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text(text, style: TextStyle(color: mutedColor(context), fontSize: 13)),
                ]),
              ),
              const Icon(Icons.chevron_right),
            ]),
          ),
        ),
      ).animate().shimmer(delay: 600.ms, duration: 1200.ms, color: AppColors.brand.withValues(alpha: .15));
}
