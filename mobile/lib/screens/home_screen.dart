import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../data.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import 'community_screens.dart';
import 'admin_screens.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppState.I;
    final hour = DateTime.now().hour;
    final greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    return Scaffold(
      body: SafeArea(
        child: LiveQuery<Map<String, dynamic>>(
          tables: const ['maintenance_bills', 'payments', 'complaints', 'visitors', 'expenses', 'memberships', 'notices'],
          fetch: () async {
            final stats = await sb.rpc('dashboard_stats', params: {'p_society': s.sid});
            final notices = await sb.from('notices').select().eq('society_id', s.sid).order('pinned', ascending: false).order('created_at', ascending: false).limit(3);
            return {'stats': Map<String, dynamic>.from(stats), 'notices': notices};
          },
          builder: (context, d, refresh) {
            final st = d['stats'] as Map<String, dynamic>;
            final notices = d['notices'] as List;
            final billed = num.parse('${st['billed_this_month']}');
            final collected = num.parse('${st['collected_this_month']}');
            final rate = billed > 0 ? (collected / billed).clamp(0, 1).toDouble() : 0.0;
            return RefreshIndicator(
              onRefresh: refresh,
              child: ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 24), children: [
                Text('$greet, ${(s.profile?['full_name'] ?? '').toString().split(' ').first}', style: TextStyle(color: mutedColor(context))),
                const SizedBox(height: 2),
                Text(s.current!.societyName, style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700))
                    .animate()
                    .fadeIn()
                    .shimmer(duration: 1800.ms, color: AppColors.brandLight.withValues(alpha: .5)),
                if (s.isManager && (st['pending_members'] ?? 0) > 0) ...[
                  const SizedBox(height: 14),
                  Card(
                    child: ListTile(
                      leading: const Icon(Icons.person_add_alt_1, color: AppColors.amber),
                      title: Text('${st['pending_members']} waiting for approval'),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const MembersScreen())),
                    ),
                  ),
                ],
                const SizedBox(height: 16),
                // Hero dues card
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(24),
                    gradient: const LinearGradient(colors: [Color(0xFF10B981), Color(0xFF047857)], begin: Alignment.topLeft, end: Alignment.bottomRight),
                    boxShadow: [BoxShadow(color: AppColors.brand.withValues(alpha: .35), blurRadius: 30, offset: const Offset(0, 12))],
                  ),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(s.isManager ? 'Collected this month' : 'Your outstanding dues', style: const TextStyle(color: Color(0xCC07090C), fontWeight: FontWeight.w500)),
                    const SizedBox(height: 6),
                    CountUpText(s.isManager ? collected : num.parse('${st['outstanding']}'), prefix: '₹',
                        style: const TextStyle(fontSize: 34, fontWeight: FontWeight.w700, color: AppColors.ink950)),
                    const SizedBox(height: 14),
                    if (s.isManager) ...[
                      ClipRRect(
                        borderRadius: BorderRadius.circular(99),
                        child: TweenAnimationBuilder<double>(
                          tween: Tween(begin: 0, end: rate),
                          duration: 1200.ms,
                          curve: Curves.easeOutCubic,
                          builder: (_, v, __) => LinearProgressIndicator(value: v, minHeight: 6, backgroundColor: const Color(0x33000000), color: AppColors.ink950),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text('${(rate * 100).round()}% of ${money(billed)} billed · ${money(st['outstanding'])} outstanding',
                          style: const TextStyle(color: Color(0xCC07090C), fontSize: 12)),
                    ] else
                      Text('${st['overdue_bills']} overdue ${st['overdue_bills'] == 1 ? 'bill' : 'bills'}', style: const TextStyle(color: Color(0xCC07090C), fontSize: 12)),
                  ]),
                ).animate().fadeIn(duration: 500.ms).scaleXY(begin: .97, end: 1, curve: Curves.easeOutBack),
                const SizedBox(height: 14),
                GridView.count(
                  crossAxisCount: 2,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  childAspectRatio: 1.55,
                  children: [
                    _Tile(Icons.build_rounded, 'Open complaints', st['open_complaints'], AppColors.amber),
                    _Tile(Icons.shield_rounded, 'Visitors today', st['visitors_today'], AppColors.sky, sub: '${st['visitors_inside']} inside'),
                    _Tile(Icons.apartment_rounded, 'Flats occupied', st['flats_occupied'], AppColors.brand, sub: 'of ${st['flats_total']}'),
                    _Tile(Icons.event_available_rounded, 'Upcoming bookings', st['bookings_upcoming'], AppColors.violet),
                  ].asMap().entries.map((e) => e.value.enter(e.key)).toList(),
                ),
                SectionTitle('Collections vs expenses'),
                Card(child: Padding(padding: const EdgeInsets.fromLTRB(8, 20, 16, 8), child: SizedBox(height: 170, child: _Chart(st['monthly'] as List)))),
                SectionTitle('Notices',
                    trailing: TextButton(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NoticesScreen())), child: const Text('All'))),
                if (notices.isEmpty) const Card(child: EmptyState(icon: Icons.campaign_outlined, title: 'No notices yet')),
                for (final (i, n) in notices.indexed)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Card(
                      child: ListTile(
                        leading: Icon(n['pinned'] == true ? Icons.push_pin : Icons.campaign_outlined, color: n['pinned'] == true ? AppColors.brand : null),
                        title: Text(n['title'], style: const TextStyle(fontWeight: FontWeight.w500)),
                        subtitle: Text(n['body'] ?? '', maxLines: 2, overflow: TextOverflow.ellipsis),
                        trailing: Text(ago(n['created_at']), style: TextStyle(fontSize: 11, color: mutedColor(context))),
                      ),
                    ).enter(i),
                  ),
                if (s.isAdmin && st['flats_total'] == 0) ...[
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    icon: const Icon(Icons.auto_awesome),
                    label: const Text('Load demo data'),
                    onPressed: () async {
                      if (await run(context, () => sb.rpc('seed_demo', params: {'p_society': s.sid}), ok: 'Demo data loaded')) refresh();
                    },
                  ),
                ],
              ]),
            );
          },
        ),
      ),
    );
  }
}

class _Tile extends StatelessWidget {
  final IconData icon;
  final String label;
  final dynamic value;
  final Color color;
  final String? sub;
  const _Tile(this.icon, this.label, this.value, this.color, {this.sub});
  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Container(
              padding: const EdgeInsets.all(7),
              decoration: BoxDecoration(color: color.withValues(alpha: .12), borderRadius: BorderRadius.circular(10)),
              child: Icon(icon, size: 16, color: color),
            ),
            const Spacer(),
            Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              CountUpText(num.tryParse('$value') ?? 0, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
              if (sub != null) ...[const SizedBox(width: 6), Padding(padding: const EdgeInsets.only(bottom: 3), child: Text(sub!, style: TextStyle(fontSize: 11, color: mutedColor(context))))],
            ]),
            Text(label, style: TextStyle(fontSize: 12, color: mutedColor(context))),
          ]),
        ),
      );
}

class _Chart extends StatelessWidget {
  final List monthly;
  const _Chart(this.monthly);
  @override
  Widget build(BuildContext context) {
    final col = [for (final (i, m) in monthly.indexed) FlSpot(i.toDouble(), num.parse('${m['collected']}').toDouble())];
    final sp = [for (final (i, m) in monthly.indexed) FlSpot(i.toDouble(), num.parse('${m['spent']}').toDouble())];
    return LineChart(
      LineChartData(
        gridData: FlGridData(show: true, drawVerticalLine: false, getDrawingHorizontalLine: (_) => FlLine(color: mutedColor(context).withValues(alpha: .12), strokeWidth: 1)),
        borderData: FlBorderData(show: false),
        titlesData: FlTitlesData(
          topTitles: const AxisTitles(),
          rightTitles: const AxisTitles(),
          leftTitles: AxisTitles(
            sideTitles: SideTitles(
              showTitles: true,
              reservedSize: 36,
              getTitlesWidget: (v, _) => Text(v >= 1000 ? '${(v / 1000).round()}k' : v.round().toString(), style: TextStyle(fontSize: 10, color: mutedColor(context))),
            ),
          ),
          bottomTitles: AxisTitles(
            sideTitles: SideTitles(
              showTitles: true,
              interval: 1,
              getTitlesWidget: (v, _) => v.toInt() < monthly.length
                  ? Padding(padding: const EdgeInsets.only(top: 6), child: Text('${monthly[v.toInt()]['label']}', style: TextStyle(fontSize: 10, color: mutedColor(context))))
                  : const SizedBox(),
            ),
          ),
        ),
        lineBarsData: [
          LineChartBarData(spots: sp, isCurved: true, color: mutedColor(context), barWidth: 1.5, dotData: const FlDotData(show: false)),
          LineChartBarData(
            spots: col,
            isCurved: true,
            color: AppColors.brand,
            barWidth: 2.5,
            dotData: const FlDotData(show: false),
            belowBarData: BarAreaData(show: true, gradient: LinearGradient(colors: [AppColors.brand.withValues(alpha: .3), AppColors.brand.withValues(alpha: 0)], begin: Alignment.topCenter, end: Alignment.bottomCenter)),
          ),
        ],
      ),
      duration: 800.ms,
    );
  }
}
