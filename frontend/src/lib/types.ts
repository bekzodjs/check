export type Role = 'admin' | 'manager' | 'employee';
export type TaskStatus = 'new' | 'in_progress' | 'completed' | 'cancelled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: string;
  full_name: string;
  company_name: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  description: string | null;
  created_by_id: string | null;
  created_by: User | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  client_id: string;
  client: Client;
  assigned_to_id: string | null;
  assigned_to: User | null;
  created_by_id: string | null;
  created_by: User | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  is_overdue: boolean;
  created_at: string;
  updated_at: string;
}

export interface TaskComment {
  id: string;
  task_id: string;
  user_id: string;
  user: User;
  comment: string;
  created_at: string;
  updated_at: string;
}

export interface Paginated<T> {
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: T[];
}

export interface DashboardSummary {
  role: Role;
  clients_total: number;
  tasks_total: number;
  tasks_by_status: Record<TaskStatus, number>;
  tasks_by_priority: Record<TaskPriority, number>;
  tasks_overdue: number;
  tasks_due_today: number;
  tasks_active: number;
  completion_rate: number;
  users?: { total: number; active: number; inactive: number; by_role: Record<Role, number> };
}

export interface DashboardTasks {
  recent: Task[];
  overdue: Task[];
  upcoming: Task[];
  timeline: { date: string; created: number; completed: number }[];
}
