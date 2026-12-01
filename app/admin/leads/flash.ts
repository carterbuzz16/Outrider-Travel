/* The words behind /admin/leads' ?done= and ?error= (./actions.ts). */
export const LEAD_FLASH_ERRORS: Readonly<Record<string, string>> = {
  bad_lead: "That request couldn't be found. Reload and try again.",
  bad_status: "That isn't a status this list knows.",
  notes_long: "Notes are up to 4,000 characters.",
  save_failed: "That didn't save. Try again, and check the logs if it keeps happening.",
};

export const LEAD_FLASH_DONE: Readonly<Record<string, string>> = {
  saved: "Saved.",
};
