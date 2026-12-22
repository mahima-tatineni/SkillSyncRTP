export const PROJECT_STATUS = {
  planning:    { label: 'Planning',    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  recruiting:  { label: 'Recruiting',  cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  in_progress: { label: 'In progress', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  completed:   { label: 'Completed',   cls: 'bg-gray-500/20 text-gray-300 border-gray-500/30' },
};

export const URGENCY = {
  low:    { label: 'Low',    cls: 'bg-gray-500/20 text-gray-300 border-gray-500/30' },
  medium: { label: 'Medium', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  high:   { label: 'High',   cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  urgent: { label: 'Urgent', cls: 'bg-red-500/15 text-red-300 border-red-500/30' },
};

export const SHOUTOUT_CATEGORIES = ['academic', 'personal', 'startup', 'other'];
export const RESOURCE_CATEGORIES = ['course', 'article', 'video', 'tool', 'book', 'other'];

// Routes reachable without a session (also used by middleware).
export const PUBLIC_PATHS = ['/', '/about', '/help', '/login', '/signup', '/setup'];
