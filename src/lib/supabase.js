import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL;
const supabaseKey = process.env.REACT_APP_SUPABASE_ANON_KEY;
export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
});

// ── AUTH ──────────────────────────────────────────────────
export const getCurrentUser = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from('user_profiles').select('*').eq('id', user.id).single();
  return { ...user, profile };
};

export const getUserProfile = async (userId) =>
  supabase.from('user_profiles').select('*').eq('id', userId).single();

export const getAllUsers = async () =>
  supabase.from('user_profiles').select('*').order('created_at');

export const updateUserRole = async (userId, role) =>
  supabase.from('user_profiles').update({ role }).eq('id', userId);

export const updateUserName = async (userId, full_name) =>
  supabase.from('user_profiles').update({ full_name }).eq('id', userId);

// ── CONTACTS ──────────────────────────────────────────────
export const getContacts = async ({ search='', state='', sector='', stage='', tag='', page=1, pageSize=50 }={}) => {
  let query = supabase.from('contacts').select('*', { count: 'exact' });
  if (search) query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,suburb.ilike.%${search}%`);
  if (state) query = query.eq('state', state);
  if (sector) query = query.eq('sector', sector);
  if (stage) query = query.eq('pipeline_stage', stage);
  if (tag) query = query.contains('tags', [tag]);
  query = query.order('name').range((page-1)*pageSize, page*pageSize-1);
  return query;
};

export const getContact = async (id) =>
  supabase.from('contacts').select('*').eq('id', id).single();

export const updateContact = async (id, updates) =>
  supabase.from('contacts').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id);

export const bulkUpsertContacts = async (contacts) =>
  supabase.from('contacts').upsert(contacts, { onConflict: 'id' });

export const detectDuplicates = async () => {
  const { data } = await supabase.from('contacts').select('id, name, email');
  const seen = {}; const dupes = [];
  data?.forEach(c => {
    const key = c.email?.toLowerCase() || c.name?.toLowerCase();
    if (seen[key]) dupes.push(c.id);
    else seen[key] = true;
  });
  if (dupes.length) await supabase.from('contacts').update({ is_duplicate: true }).in('id', dupes);
  return dupes.length;
};

// ── DEALS ─────────────────────────────────────────────────
export const getDeals = async (contactId) => {
  let query = supabase.from('deals').select('*, contacts(name,state,email)').order('created_at', { ascending: false });
  if (contactId) query = query.eq('contact_id', contactId);
  return query;
};
export const createDeal = async (deal) => supabase.from('deals').insert(deal).select().single();
export const updateDeal = async (id, updates) => supabase.from('deals').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id);
export const deleteDeal = async (id) => supabase.from('deals').delete().eq('id', id);

// ── TASKS ─────────────────────────────────────────────────
export const getTasks = async ({ contactId, status, overdue }={}) => {
  let query = supabase.from('tasks').select('*, contacts(name,state)').order('due_date');
  if (contactId) query = query.eq('contact_id', contactId);
  if (status) query = query.eq('status', status);
  if (overdue) query = query.lt('due_date', new Date().toISOString().split('T')[0]).neq('status','Done');
  return query;
};
export const createTask = async (task) => supabase.from('tasks').insert(task).select().single();
export const updateTask = async (id, updates) => supabase.from('tasks').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id);
export const deleteTask = async (id) => supabase.from('tasks').delete().eq('id', id);

// ── EMAILS ────────────────────────────────────────────────
export const getEmails = async (contactId) =>
  supabase.from('emails').select('*, contacts(name,email)').eq('contact_id', contactId).order('sent_at', { ascending: false });
export const logEmail = async (email) => supabase.from('emails').insert(email).select().single();
export const getAllEmails = async () =>
  supabase.from('emails').select('*, contacts(name,email,state)').order('sent_at', { ascending: false }).limit(500);
export const getScheduledEmails = async () =>
  supabase.from('emails').select('*, contacts(name,email)').eq('status','Scheduled').order('scheduled_at');

// ── TICKETS ───────────────────────────────────────────────
export const getTickets = async ({ contactId, status }={}) => {
  let query = supabase.from('tickets').select('*, contacts(name,state,email)').order('created_at', { ascending: false });
  if (contactId) query = query.eq('contact_id', contactId);
  if (status) query = query.eq('status', status);
  return query;
};
export const createTicket = async (ticket) => supabase.from('tickets').insert(ticket).select().single();
export const updateTicket = async (id, updates) => supabase.from('tickets').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id);
export const closeTicket = async (id, createdAt) => {
  const hours = (new Date() - new Date(createdAt)) / 3600000;
  return supabase.from('tickets').update({ status: 'Closed', resolved_at: new Date().toISOString(), response_time_hours: parseFloat(hours.toFixed(1)), updated_at: new Date().toISOString() }).eq('id', id);
};

// ── ACTIVITIES ────────────────────────────────────────────
export const getActivities = async (contactId) =>
  supabase.from('activities').select('*').eq('contact_id', contactId).order('created_at', { ascending: false }).limit(30);
export const logActivity = async (contactId, type, description, createdBy='') =>
  supabase.from('activities').insert({ contact_id: contactId, type, description, created_by: createdBy });

// ── SALES TARGETS ─────────────────────────────────────────
export const getSalesTargets = async () =>
  supabase.from('sales_targets').select('*').order('created_at', { ascending: false });
export const createSalesTarget = async (target) => supabase.from('sales_targets').insert(target).select().single();
export const updateSalesTarget = async (id, updates) => supabase.from('sales_targets').update(updates).eq('id', id);
export const deleteSalesTarget = async (id) => supabase.from('sales_targets').delete().eq('id', id);

// ── DASHBOARD STATS ───────────────────────────────────────
export const getDashboardStats = async () => {
  const [contacts, tasks, deals, tickets] = await Promise.all([
    supabase.from('contacts').select('state,sector,pipeline_stage', { count: 'exact' }),
    supabase.from('tasks').select('status,due_date,priority'),
    supabase.from('deals').select('stage,value,created_at'),
    supabase.from('tickets').select('status,priority,response_time_hours'),
  ]);
  return { contacts, tasks, deals, tickets };
};
