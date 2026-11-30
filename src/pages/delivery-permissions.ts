type User = {roles: string[]; permissions?: string[]};
export type DeliveryModule = 'CM'|'PM'|'KB'|'SC';
export function deliveryAllowed(user: User | undefined, module: DeliveryModule, action: 'CREATE'|'REVIEW'|'APPROVE'): boolean {
  if (!user) return false;
  if (user.roles.some(role=>role==='ADMIN'||role==='MANAGER')) return true;
  const permissions=user.permissions??[];
  return permissions.includes('*') || permissions.includes(`${module}_${action}`) ||
    (action==='REVIEW' && permissions.includes(`${module}_APPROVE`));
}
