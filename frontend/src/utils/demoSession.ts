import type { OrganizationType } from '../types';

const DEMO_PORTAL_KEY = 'smartfood_demo_portals';

function readDemoPortals(): OrganizationType[] {
  try {
    const raw = window.sessionStorage.getItem(DEMO_PORTAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OrganizationType[]) : [];
  } catch {
    return [];
  }
}

export function isDemoPortalActive(portal: OrganizationType): boolean {
  return readDemoPortals().includes(portal);
}

export function enableDemoPortal(portal: OrganizationType): void {
  const current = readDemoPortals();
  if (!current.includes(portal)) {
    window.sessionStorage.setItem(DEMO_PORTAL_KEY, JSON.stringify([...current, portal]));
  }
}

export function clearDemoPortal(portal: OrganizationType): void {
  const next = readDemoPortals().filter((p) => p !== portal);
  window.sessionStorage.setItem(DEMO_PORTAL_KEY, JSON.stringify(next));
}
