// PostgREST select strings shared by the pages and the integration test (tests/api.test.mjs).
const LEAD = 'lead:profiles!projects_lead_id_fkey(id,name)';

export const Q = {
  projectList: `*, ${LEAD}, project_members(count)`,
  projectDetail: `*, ${LEAD}, project_members(role, joined_at, user:profiles(id,name,skills))`,
  myProjects: `role, project:projects(*, ${LEAD}, project_members(count))`,
  requestList:
    '*, from:profiles!requests_from_id_fkey(id,name), to:profiles!requests_to_id_fkey(id,name), project:projects(id,title)',
  requestInbox:
    'id, type, message, created_at, from:profiles!requests_from_id_fkey(id,name), project:projects(id,title)',
  shoutoutList: '*, author:profiles(id,name)',
  resourceList: '*, author:profiles!resources_author_id_fkey(id,name), votes:resource_votes(count)',
  personProjects: 'role, project:projects(id,title,status)',
  personCard: 'id,name,bio,college,degree,year,skills,availability',
};
