
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL =
  'https://ghkfwunxneufledpthyx.supabase.co';

const SUPABASE_KEY =
  'sb_publishable_R4x0Ll3pjXM6QmqSysAxwg_mbxvhbzx';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
