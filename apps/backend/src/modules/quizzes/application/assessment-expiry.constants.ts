// The daily check that reminds a member their certificate expires soon (Document 1 section 10.2).
export const ASSESSMENT_QUEUE = "assessments";
export const JOB_EXPIRY_REMINDERS = "expiry-reminders";
export const EXPIRY_SCHEDULER_ID = "assessment-expiry-reminders";
/** Once a day; each reminder is sent once, so a repeated or overlapping run is harmless. */
export const EXPIRY_CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
