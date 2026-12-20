import 'dart:async';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

final sb = Supabase.instance.client;

class Membership {
  final String id, societyId, role, status;
  final String? flatId;
  final Map<String, dynamic> society;
  Membership(Map<String, dynamic> m)
      : id = m['id'],
        societyId = m['society_id'],
        role = m['role'],
        status = m['status'],
        flatId = m['flat_id'],
        society = Map<String, dynamic>.from(m['societies'] ?? {});
  String get societyName => society['name'] ?? '';
}

/// App-wide state: session, profile, memberships and the selected society.
class AppState extends ChangeNotifier {
  static final AppState I = AppState._();
  AppState._();

  Session? session;
  Map<String, dynamic>? profile;
  List<Membership> memberships = [];
  String? _selected;
  bool loading = true;
  StreamSubscription<AuthState>? _authSub;
  RealtimeChannel? _chan;
  ThemeMode themeMode = ThemeMode.dark;

  Membership? get current {
    final active = memberships.where((m) => m.status == 'active').toList();
    if (active.isEmpty) return null;
    return active.firstWhere((m) => m.societyId == _selected, orElse: () => active.first);
  }

  String get sid => current?.societyId ?? '';
  String? get role => current?.role;
  bool get isManager => role == 'admin' || role == 'committee';
  bool get isAdmin => role == 'admin';
  bool get isGate => role == 'admin' || role == 'committee' || role == 'guard';
  bool get isTeam => role == 'admin' || role == 'committee' || role == 'staff';
  List<Membership> get pending => memberships.where((m) => m.status == 'pending').toList();

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _selected = prefs.getString('society');
    themeMode = prefs.getString('theme') == 'light' ? ThemeMode.light : ThemeMode.dark;
    session = sb.auth.currentSession;
    _authSub = sb.auth.onAuthStateChange.listen((s) async {
      final changed = s.session?.user.id != session?.user.id;
      session = s.session;
      if (changed) await reload();
      notifyListeners();
    });
    await reload();
  }

  Future<void> reload() async {
    loading = true;
    notifyListeners();
    final uid = session?.user.id;
    if (uid == null) {
      profile = null;
      memberships = [];
      _chan?.unsubscribe();
      _chan = null;
    } else {
      try {
        profile = await sb.from('profiles').select().eq('id', uid).maybeSingle();
        final rows = await sb.from('memberships').select('id, society_id, role, status, flat_id, societies(*)').eq('user_id', uid).order('created_at');
        memberships = (rows as List).map((r) => Membership(r)).toList();
      } catch (_) {}
      _chan ??= sb
          .channel('my-memberships')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'memberships',
            filter: PostgresChangeFilter(type: PostgresChangeFilterType.eq, column: 'user_id', value: uid),
            callback: (_) => reload(),
          )
          .subscribe();
    }
    loading = false;
    notifyListeners();
  }

  Future<void> select(String societyId) async {
    _selected = societyId;
    (await SharedPreferences.getInstance()).setString('society', societyId);
    notifyListeners();
  }

  Future<void> toggleTheme() async {
    themeMode = themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
    (await SharedPreferences.getInstance()).setString('theme', themeMode == ThemeMode.dark ? 'dark' : 'light');
    notifyListeners();
  }

  Future<void> signOut() async {
    await sb.auth.signOut();
    (await SharedPreferences.getInstance()).remove('society');
  }

  @override
  void dispose() {
    _authSub?.cancel();
    super.dispose();
  }
}
