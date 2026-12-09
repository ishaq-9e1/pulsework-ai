export function activityLink(entry, profile = {}) {
  if (entry.type.startsWith("user.")) return profile.role === "Admin" ? "/users" : "/settings";
  if (entry.type.startsWith("team.")) return "/team";
  if (entry.type.startsWith("project.")) return "/projects";
  if (profile.role === "Employee" && entry.targetUser !== profile._id) return "/tasks";
  return entry.task && entry.type !== "task.deleted" ? "/tasks/" + entry.task : "/tasks";
}
