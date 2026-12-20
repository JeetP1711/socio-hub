import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../data.dart';
import '../state.dart';
import '../theme.dart';

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});
  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  bool signUp = false, busy = false, hide = true;
  final name = TextEditingController(), phone = TextEditingController(), email = TextEditingController(), pass = TextEditingController();
  final form = GlobalKey<FormState>();

  Future<void> submit() async {
    if (!form.currentState!.validate()) return;
    setState(() => busy = true);
    try {
      if (signUp) {
        final r = await sb.auth.signUp(email: email.text.trim(), password: pass.text, data: {'full_name': name.text.trim(), 'phone': phone.text.trim()});
        if (r.session == null && mounted) toast(context, 'Check your email to confirm, then sign in.');
      } else {
        await sb.auth.signInWithPassword(email: email.text.trim(), password: pass.text);
      }
    } catch (e) {
      if (mounted) toast(context, errText(e), error: true);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> reset() async {
    if (email.text.trim().isEmpty) return toast(context, 'Enter your email first');
    await run(context, () => sb.auth.resetPasswordForEmail(email.text.trim()), ok: 'Reset link sent to your email');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.ink950,
      body: Stack(children: [
        // soft aurora glow
        Positioned(
          top: -160,
          left: -80,
          right: -80,
          child: Container(
            height: 420,
            decoration: BoxDecoration(
              gradient: RadialGradient(colors: [AppColors.brand.withValues(alpha: .35), Colors.transparent]),
            ),
          ).animate(onPlay: (c) => c.repeat(reverse: true)).scaleXY(begin: 1, end: 1.15, duration: 5.seconds, curve: Curves.easeInOut),
        ),
        SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Form(
                key: form,
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                    const Icon(Icons.home_work_rounded, color: AppColors.brandLight, size: 30),
                    const SizedBox(width: 8),
                    Text('SocioHub', style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700, color: Colors.white)),
                  ]).animate().fadeIn(duration: 500.ms),
                  const SizedBox(height: 36),
                  Text(signUp ? 'Create your account' : 'Welcome back',
                          style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w600, color: Colors.white))
                      .animate(key: ValueKey(signUp))
                      .fadeIn(duration: 500.ms)
                      .blurXY(begin: 8, end: 0)
                      .moveY(begin: -8, end: 0),
                  const SizedBox(height: 6),
                  Text(signUp ? 'The same account works on the website.' : 'Sign in to your society.', style: const TextStyle(color: AppColors.muted)),
                  const SizedBox(height: 28),
                  if (signUp) ...[
                    TextFormField(controller: name, decoration: const InputDecoration(labelText: 'Full name'), validator: (v) => (v ?? '').trim().isEmpty ? 'Required' : null),
                    const SizedBox(height: 12),
                    TextFormField(controller: phone, decoration: const InputDecoration(labelText: 'Phone'), keyboardType: TextInputType.phone),
                    const SizedBox(height: 12),
                  ],
                  TextFormField(
                    controller: email,
                    decoration: const InputDecoration(labelText: 'Email'),
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.email],
                    validator: (v) => (v ?? '').contains('@') ? null : 'Enter a valid email',
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: pass,
                    obscureText: hide,
                    decoration: InputDecoration(
                      labelText: 'Password',
                      suffixIcon: IconButton(icon: Icon(hide ? Icons.visibility_outlined : Icons.visibility_off_outlined, size: 20), onPressed: () => setState(() => hide = !hide)),
                    ),
                    validator: (v) => (v ?? '').length < 6 ? 'At least 6 characters' : null,
                    onFieldSubmitted: (_) => submit(),
                  ),
                  const SizedBox(height: 22),
                  FilledButton(
                    onPressed: busy ? null : submit,
                    child: busy ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)) : Text(signUp ? 'Create account' : 'Sign in'),
                  ),
                  const SizedBox(height: 12),
                  Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                    TextButton(onPressed: () => setState(() => signUp = !signUp), child: Text(signUp ? 'I have an account' : 'Create account')),
                    if (!signUp) TextButton(onPressed: reset, child: const Text('Forgot password?')),
                  ]),
                ]).animate().fadeIn(duration: 400.ms).moveY(begin: 16, end: 0),
              ),
            ),
          ),
        ),
      ]),
    );
  }
}
