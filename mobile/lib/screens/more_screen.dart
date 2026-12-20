import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import '../config.dart';
import '../data.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'admin_screens.dart';
import 'community_screens.dart';
import 'onboarding_screen.dart';

class MoreScreen extends StatelessWidget {
  const MoreScreen({super.key});

  void go(BuildContext c, Widget w) => Navigator.push(c, MaterialPageRoute(builder: (_) => w));

  Future<void> editProfile(BuildContext context) async {
    final s = AppState.I;
    final f = await showFormSheet(context, title: 'Your profile', fields: [
      FieldDef('full_name', 'Full name', required: true, initial: s.profile?['full_name']),
      FieldDef('phone', 'Phone', type: 'phone', initial: s.profile?['phone']),
    ]);
    if (f == null || !context.mounted) return;
    if (await run(context, () => sb.from('profiles').update(f).eq('id', s.session!.user.id), ok: 'Profile updated')) s.reload();
  }

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    final society = s.current!.society;
    final items = <(IconData, String, Widget)>[
      (Icons.campaign_outlined, 'Notice board', const NoticesScreen()),
      (Icons.event_available_outlined, 'Amenities', const AmenitiesScreen()),
      (Icons.how_to_vote_outlined, 'Polls', const PollsScreen()),
      (Icons.account_balance_wallet_outlined, 'Expenses', const ExpensesScreen()),
      (Icons.apartment_outlined, 'Flats', const FlatsScreen()),
      (Icons.people_outline, 'Residents & team', const MembersScreen()),
      if (s.role != 'resident') (Icons.badge_outlined, 'Staff', const StaffScreen()),
    ];
    return Scaffold(
      appBar: AppBar(title: const Text('More')),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 32), children: [
        Card(
          child: ListTile(
            contentPadding: const EdgeInsets.all(14),
            leading: Avatar(s.profile?['full_name'], size: 44),
            title: Text(s.profile?['full_name'] ?? '', style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text('${s.session?.user.email ?? ''}\n${titleCase(s.role)} · ${s.current!.societyName}'),
            isThreeLine: true,
            trailing: const Icon(Icons.edit_outlined, size: 18),
            onTap: () => editProfile(context),
          ),
        ),
        const SizedBox(height: 14),
        GridView.count(
          crossAxisCount: 3,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          children: [
            for (final (i, it) in items.indexed)
              Card(
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  onTap: () => go(context, it.$3),
                  child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(color: AppColors.brand.withValues(alpha: .1), borderRadius: BorderRadius.circular(14)),
                      child: Icon(it.$1, color: AppColors.brand),
                    ),
                    const SizedBox(height: 8),
                    Text(it.$2, textAlign: TextAlign.center, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500)),
                  ]),
                ),
              ).enter(i),
          ],
        ),
        const SectionTitle('Society'),
        Card(
          child: Column(children: [
            ListTile(
              leading: const Icon(Icons.key_outlined),
              title: const Text('Invite code'),
              subtitle: Text(society['invite_code'] ?? '', style: const TextStyle(letterSpacing: 3, fontWeight: FontWeight.w600, color: AppColors.brand)),
              trailing: IconButton(
                icon: const Icon(Icons.share_outlined),
                onPressed: () => launchUrl(
                  Uri.parse('https://wa.me/?text=${Uri.encodeComponent('Join ${s.current!.societyName} on SocioHub. Install the app or open $webAppUrl and use invite code ${society['invite_code']}')}'),
                  mode: LaunchMode.externalApplication,
                ),
              ),
              onTap: () {
                Clipboard.setData(ClipboardData(text: society['invite_code'] ?? ''));
                toast(context, 'Copied');
              },
            ),
            const Divider(),
            if (s.memberships.where((m) => m.status == 'active').length > 1) ...[
              ListTile(
                leading: const Icon(Icons.swap_horiz),
                title: const Text('Switch society'),
                onTap: () => showModalBottomSheet(
                  context: context,
                  builder: (_) => ListView(shrinkWrap: true, children: [
                    for (final m in s.memberships.where((m) => m.status == 'active'))
                      ListTile(
                        title: Text(m.societyName),
                        subtitle: Text(titleCase(m.role)),
                        trailing: m.societyId == s.sid ? const Icon(Icons.check, color: AppColors.brand) : null,
                        onTap: () {
                          Navigator.pop(context);
                          s.select(m.societyId);
                        },
                      ),
                  ]),
                ),
              ),
              const Divider(),
            ],
            ListTile(leading: const Icon(Icons.add_home_outlined), title: const Text('Create or join another society'), onTap: () => go(context, const OnboardingScreen(adding: true))),
            const Divider(),
            ListTile(
              leading: Icon(s.themeMode == ThemeMode.dark ? Icons.light_mode_outlined : Icons.dark_mode_outlined),
              title: Text(s.themeMode == ThemeMode.dark ? 'Light mode' : 'Dark mode'),
              onTap: s.toggleTheme,
            ),
            const Divider(),
            ListTile(leading: const Icon(Icons.language), title: const Text('Open web dashboard'), onTap: () => launchUrl(Uri.parse(webAppUrl), mode: LaunchMode.externalApplication)),
          ]),
        ),
        const SizedBox(height: 14),
        OutlinedButton.icon(
          icon: const Icon(Icons.logout, color: AppColors.red),
          label: const Text('Sign out', style: TextStyle(color: AppColors.red)),
          onPressed: () async {
            if (await confirmDialog(context, 'Sign out of SocioHub?')) s.signOut();
          },
        ),
      ]),
    );
  }
}
