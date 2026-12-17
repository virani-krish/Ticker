export interface User {
  id: string;
  name: string;
  email: string;
  timezone: string;
  theme: 'light' | 'dark';
  pushNotificationsEnabled: boolean;
}

export interface Category {
  _id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  status: 'Active' | 'Inactive';
  createdAt: string;
  updatedAt: string;
}

export type TaskPriority = 'Low' | 'Medium' | 'High';
export type TaskStatus = 'Pending' | 'In Progress' | 'Paused' | 'Completed';

export interface Task {
  _id: string;
  title: string;
  description: string;
  categoryId: Category | string;
  priority: TaskPriority;
  status: TaskStatus;
  scheduledDate?: string | null;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  dueDate?: string | null;
  estimatedDuration: number;
  actualTimeSpent: number; // seconds
  completedAt?: string | null;
  sessionCount?: number;
  lastSessionDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TimeSession {
  _id: string;
  taskId: Task | string;
  categoryId: Category | string;
  startTime: string;
  endTime: string | null;
  duration: number;
  sessionType: 'automatic' | 'manual';
  status: 'active' | 'completed';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  _id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  remindAt: string;
  recurrence: 'None' | 'Daily' | 'Weekly' | 'Monthly';
  relatedTaskId?: { _id: string; title: string } | string | null;
  status: 'Pending' | 'Completed';
  notificationSent: boolean;
  lastTriggeredAt?: string | null;
  createdAt: string;
}

export interface Goal {
  _id: string;
  title: string;
  description: string;
  goalType: 'Daily' | 'Weekly';
  trackingMode: 'todo' | 'task';
  categoryId?: Category | string | null;
  relatedTaskId?: { _id: string; title: string; status: TaskStatus } | string | null;
  targetDuration: number;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Achieved' | 'Missed';
  progress?: {
    targetSeconds: number;
    actualSeconds: number;
    remainingSeconds: number;
    completionPercentage: number;
    achieved: boolean;
  };
  createdAt: string;
}

export type NoteColor = 'none' | 'purple' | 'blue' | 'green' | 'orange';

export interface Note {
  _id: string;
  title: string;
  content: string;
  categoryId?: Category | string | null;
  relatedTaskId?: { _id: string; title: string; status: TaskStatus } | string | null;
  color: NoteColor;
  tags: string[];
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  _id: string;
  title: string;
  message: string;
  type: 'reminder' | 'goal' | 'system';
  isRead: boolean;
  relatedTaskId?: string | null;
  relatedReminderId?: string | null;
  createdAt: string;
}
