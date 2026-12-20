import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../data.dart';
import '../theme.dart';

bool isDark(BuildContext c) => Theme.of(c).brightness == Brightness.dark;
Color mutedColor(BuildContext c) => isDark(c) ? AppColors.muted : const Color(0xFF71717A);

const _tone = <String, Color>{
  'paid': AppColors.brand, 'active': AppColors.brand, 'resolved': AppColors.brand, 'inside': AppColors.brand, 'confirmed': AppColors.brand, 'owner_occupied': AppColors.brand,
  'pending': AppColors.amber, 'partial': AppColors.amber, 'waiting': AppColors.amber, 'open': AppColors.amber, 'high': AppColors.amber, 'guard': AppColors.amber,
  'expected': AppColors.sky, 'assigned': AppColors.sky, 'medium': AppColors.sky, 'committee': AppColors.sky, 'rented': AppColors.sky,
  'in_progress': AppColors.violet, 'admin': AppColors.violet,
  'overdue': AppColors.red, 'rejected': AppColors.red, 'denied': AppColors.red, 'critical': AppColors.red,
};

class StatusBadge extends StatelessWidget {
  final String text;
  final Color? color;
  const StatusBadge(this.text, {super.key, this.color});
  @override
  Widget build(BuildContext context) {
    final c = color ?? _tone[text] ?? mutedColor(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(color: c.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(99), border: Border.all(color: c.withValues(alpha: 0.25))),
      child: Text(titleCase(text), style: TextStyle(fontSize: 11, fontWeight: FontWeight.w500, color: c)),
    );
  }
}

class Avatar extends StatelessWidget {
  final String? name;
  final double size;
  const Avatar(this.name, {super.key, this.size = 36});
  @override
  Widget build(BuildContext context) {
    final parts = (name ?? '?').trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).take(2);
    final ini = parts.map((p) => p[0].toUpperCase()).join();
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: LinearGradient(colors: [AppColors.brandLight.withValues(alpha: .35), AppColors.brand.withValues(alpha: .15)]),
      ),
      child: Text(ini.isEmpty ? '?' : ini, style: TextStyle(fontSize: size * .36, fontWeight: FontWeight.w600, color: AppColors.brandLight)),
    );
  }
}

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? text;
  const EmptyState({super.key, required this.icon, required this.title, this.text});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 24),
        child: Column(children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: AppColors.brand.withValues(alpha: .1), borderRadius: BorderRadius.circular(18)),
            child: Icon(icon, color: AppColors.brand),
          ),
          const SizedBox(height: 14),
          Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
          if (text != null) ...[const SizedBox(height: 6), Text(text!, textAlign: TextAlign.center, style: TextStyle(color: mutedColor(context), fontSize: 13))],
        ]),
      ).animate().fadeIn(duration: 400.ms).moveY(begin: 8, end: 0);
}

/// Counts up from 0 to [value] (React Bits CountUp, Flutter edition).
class CountUpText extends StatelessWidget {
  final num value;
  final String prefix;
  final TextStyle? style;
  const CountUpText(this.value, {super.key, this.prefix = '', this.style});
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: value.toDouble()),
        duration: const Duration(milliseconds: 1100),
        curve: Curves.easeOutCubic,
        builder: (_, v, __) => Text(prefix.isEmpty ? v.round().toString() : money(v), style: style),
      );
}

/// Staggered entrance for list items.
extension Entrance on Widget {
  Widget enter(int i) => animate(delay: (40 * (i < 12 ? i : 12)).ms).fadeIn(duration: 350.ms, curve: Curves.easeOut).moveY(begin: 10, end: 0, curve: Curves.easeOutCubic);
}

class SectionTitle extends StatelessWidget {
  final String text;
  final Widget? trailing;
  const SectionTitle(this.text, {super.key, this.trailing});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 20, 4, 10),
        child: Row(children: [
          Expanded(child: Text(text, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15))),
          if (trailing != null) trailing!,
        ]),
      );
}

/* ───────── Generic form bottom sheet ───────── */

class FieldDef {
  final String name, label;
  final String type; // text | number | multiline | select | date | datetime | time | phone | bool
  final List<(String, String)>? options; // (value, label)
  final bool required;
  final String? initial;
  final String? hint;
  const FieldDef(this.name, this.label, {this.type = 'text', this.options, this.required = false, this.initial, this.hint});
}

List<(String, String)> opts(List<String> v) => v.map((x) => (x, titleCase(x))).toList();

/// Shows a bottom-sheet form; returns the values (empty strings → null), or null if dismissed.
Future<Map<String, dynamic>?> showFormSheet(BuildContext context, {required String title, required List<FieldDef> fields, String submit = 'Save'}) {
  return showModalBottomSheet<Map<String, dynamic>>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _FormSheet(title: title, fields: fields, submit: submit),
  );
}

class _FormSheet extends StatefulWidget {
  final String title, submit;
  final List<FieldDef> fields;
  const _FormSheet({required this.title, required this.fields, required this.submit});
  @override
  State<_FormSheet> createState() => _FormSheetState();
}

class _FormSheetState extends State<_FormSheet> {
  final _form = GlobalKey<FormState>();
  late final Map<String, dynamic> values = {for (final f in widget.fields) f.name: f.type == 'bool' ? f.initial == 'true' : f.initial};

  Future<void> _pickDate(FieldDef f, {bool withTime = false, bool timeOnly = false}) async {
    final now = DateTime.now();
    DateTime d = now;
    if (!timeOnly) {
      final picked = await showDatePicker(context: context, firstDate: DateTime(now.year - 5), lastDate: DateTime(now.year + 5), initialDate: now);
      if (picked == null) return;
      d = picked;
    }
    if (withTime || timeOnly) {
      final t = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(now));
      if (t == null) return;
      d = DateTime(d.year, d.month, d.day, t.hour, t.minute);
    }
    setState(() {
      if (timeOnly) {
        values[f.name] = '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
      } else if (withTime) {
        values[f.name] = d.toUtc().toIso8601String();
      } else {
        values[f.name] = d.toIso8601String().substring(0, 10);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
        child: Form(
          key: _form,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(widget.title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
            const SizedBox(height: 18),
            for (final f in widget.fields) ...[
              _field(f),
              const SizedBox(height: 12),
            ],
            const SizedBox(height: 6),
            FilledButton(
              onPressed: () {
                if (!_form.currentState!.validate()) return;
                _form.currentState!.save();
                final out = <String, dynamic>{};
                values.forEach((k, v) => out[k] = (v is String && v.trim().isEmpty) ? null : (v is String ? v.trim() : v));
                for (final f in widget.fields) {
                  if (f.type == 'number' && out[f.name] != null) out[f.name] = num.tryParse(out[f.name]);
                }
                Navigator.pop(context, out);
              },
              child: Text(widget.submit),
            ),
          ]),
        ),
      ),
    );
  }

  Widget _field(FieldDef f) {
    String? validator(String? v) => f.required && (v == null || v.trim().isEmpty) ? 'Required' : null;
    switch (f.type) {
      case 'select':
        return DropdownButtonFormField<String>(
          initialValue: (f.options ?? []).any((o) => o.$1 == values[f.name]) ? values[f.name] : null,
          decoration: InputDecoration(labelText: f.label),
          items: [
            if (!f.required) const DropdownMenuItem(value: null, child: Text('—')),
            for (final o in f.options ?? []) DropdownMenuItem(value: o.$1, child: Text(o.$2)),
          ],
          validator: (v) => f.required && v == null ? 'Required' : null,
          onChanged: (v) => values[f.name] = v,
        );
      case 'bool':
        return SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(f.label),
          value: values[f.name] == true,
          onChanged: (v) => setState(() => values[f.name] = v),
        );
      case 'date':
      case 'datetime':
      case 'time':
        final v = values[f.name] as String?;
        final shown = v == null ? '' : (f.type == 'datetime' ? fmtDateTime(v) : f.type == 'date' ? fmtDate(v) : v);
        return TextFormField(
          key: ValueKey('${f.name}$v'),
          readOnly: true,
          initialValue: shown,
          decoration: InputDecoration(labelText: f.label, suffixIcon: const Icon(Icons.calendar_today_outlined, size: 18)),
          validator: (_) => f.required && values[f.name] == null ? 'Required' : null,
          onTap: () => _pickDate(f, withTime: f.type == 'datetime', timeOnly: f.type == 'time'),
        );
      default:
        return TextFormField(
          initialValue: f.initial,
          decoration: InputDecoration(labelText: f.label, hintText: f.hint),
          keyboardType: f.type == 'number' ? const TextInputType.numberWithOptions(decimal: true) : f.type == 'phone' ? TextInputType.phone : null,
          maxLines: f.type == 'multiline' ? 4 : 1,
          validator: validator,
          onSaved: (v) => values[f.name] = v,
        );
    }
  }
}

Future<bool> confirmDialog(BuildContext context, String text) async =>
    await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        content: Text(text),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Yes')),
        ],
      ),
    ) ??
    false;
