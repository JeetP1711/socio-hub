/// Supabase credentials. Pass them at build time:
///   flutter build apk --dart-define=SUPABASE_URL=https://xxxx.supabase.co --dart-define=SUPABASE_ANON_KEY=eyJ...
/// The anon key is public by design; Row-Level Security in the database protects the data.
const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
const supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');
const webAppUrl = String.fromEnvironment('WEB_URL', defaultValue: 'https://socio-hub-eight.vercel.app');
