import { createSupabase, supabase } from './supabase';

describe('createSupabase', () => {
  it('is null without a configured project, so the app stays local', () => {
    expect(supabase).toBeNull();
    expect(createSupabase(undefined, undefined)).toBeNull();
    expect(createSupabase('https://example.supabase.co', '')).toBeNull();
    expect(createSupabase('', 'key')).toBeNull();
  });

  it('creates a client when a project is configured', () => {
    const client = createSupabase('https://example.supabase.co', 'publishable-key');
    expect(client).not.toBeNull();
    void client?.auth.stopAutoRefresh();
  });
});
