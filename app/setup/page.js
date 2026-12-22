export const metadata = { title: 'Setup required - SkillSync' };

export default function Setup() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-bold">Connect Supabase to continue</h1>
      <p className="mt-3 text-gray-300">
        SkillSync stores its data in Supabase (PostgreSQL). The environment variables below are not set yet.
      </p>
      <ol className="mt-6 list-decimal space-y-3 pl-5 text-gray-300">
        <li>Create a free project at <a className="text-indigo-300 underline" href="https://supabase.com">supabase.com</a>.</li>
        <li>Open the SQL editor and run <code className="rounded bg-gray-800 px-1">supabase/migrations/0001_schema.sql</code>, then <code className="rounded bg-gray-800 px-1">supabase/seed.sql</code> for demo data.</li>
        <li>Copy <code className="rounded bg-gray-800 px-1">.env.example</code> to <code className="rounded bg-gray-800 px-1">.env.local</code> and fill in the project URL and anon key (Project Settings → API).</li>
        <li>Restart <code className="rounded bg-gray-800 px-1">npm run dev</code>.</li>
      </ol>
      <p className="mt-6 text-sm text-gray-400">Full instructions are in the README.</p>
    </div>
  );
}
