import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'config.dart';
import 'state.dart';
import 'theme.dart';
import 'screens/auth_screen.dart';
import 'screens/onboarding_screen.dart';
import 'screens/shell.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(statusBarColor: Colors.transparent));
  if (supabaseUrl.isNotEmpty) {
    await Supabase.initialize(url: supabaseUrl, publishableKey: supabaseAnonKey);
    await AppState.I.init();
  }
  runApp(const SocioHubApp());
}

class SocioHubApp extends StatelessWidget {
  const SocioHubApp({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: supabaseUrl.isEmpty ? ValueNotifier(0) : AppState.I,
      builder: (context, _) => MaterialApp(
        title: 'SocioHub',
        debugShowCheckedModeBanner: false,
        theme: buildTheme(Brightness.light),
        darkTheme: buildTheme(Brightness.dark),
        themeMode: supabaseUrl.isEmpty ? ThemeMode.dark : AppState.I.themeMode,
        home: const _Root(),
      ),
    );
  }
}

class _Root extends StatelessWidget {
  const _Root();
  @override
  Widget build(BuildContext context) {
    if (supabaseUrl.isEmpty) {
      return const Scaffold(
        body: Center(
          child: Padding(
            padding: EdgeInsets.all(32),
            child: Text(
              'Supabase is not configured.\n\nBuild with:\n--dart-define=SUPABASE_URL=...\n--dart-define=SUPABASE_ANON_KEY=...',
              textAlign: TextAlign.center,
            ),
          ),
        ),
      );
    }
    final s = AppState.I;
    Widget child;
    if (s.session == null) {
      child = const AuthScreen();
    } else if (s.loading && s.memberships.isEmpty) {
      child = const Scaffold(body: Center(child: CircularProgressIndicator(strokeWidth: 2)));
    } else if (s.current == null) {
      child = const OnboardingScreen();
    } else {
      child = Shell(key: ValueKey(s.sid));
    }
    return AnimatedSwitcher(duration: const Duration(milliseconds: 350), child: child);
  }
}
