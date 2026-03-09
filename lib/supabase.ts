import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://maenauxkjpjiokfjdcde.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hZW5hdXhranBqaW9rZmpkY2RlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI5OTQ1MDYsImV4cCI6MjA4ODU3MDUwNn0.sJAg8sBMCN_MWngy8fy6B_ZKsPqtyOW2pxp249RZ1SQ';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);