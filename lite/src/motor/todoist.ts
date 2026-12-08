/** Lite no tiene Todoist: las rutas de avisos del servidor funcionan igual sin enlazar nada. */
export async function loadTodoist(_userId: string): Promise<{ token?: string; phoneAlerts?: boolean } | null> { return null; }
export function pushLater(_userId: string, _reminderId: string) {}
export async function deleteTask(_userId: string, _taskId: string) {}
