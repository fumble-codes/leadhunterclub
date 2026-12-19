const ALLOWED_AUTOPILOT_EMAILS = new Set(['dualsparkstudio@gmail.com'])

export function isAutopilotAllowedEmail(email?: string | null): boolean {
  if (!email) return false
  return ALLOWED_AUTOPILOT_EMAILS.has(email.trim().toLowerCase())
}
