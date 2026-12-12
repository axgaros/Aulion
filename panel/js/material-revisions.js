// Match the full request/revision identity. Never resolve r1 globally.
export function resolveMaterialRevision(workspace, material) {
  const request = workspace?.requests?.find(r=>r.requestId===material?.requestId);
  if (!request || !material.revision || (material.activityId && request.activityId!==material.activityId)) return null;
  const state=request.workflowState;
  const attempt=(request.attempts||state?.attempts||[]).find(a=>a.revision===material.revision && a.state==='VALIDATED');
  const record=attempt && workspace.revisions?.find(r=>r.requestId===request.requestId && r.attemptId===attempt.attemptId && (!material.activityId||r.activityId===material.activityId));
  const proposal=attempt?.proposal||record?.proposal||((state?.proposalRevision===material.revision || (state?.revision===material.revision&&['APPROVED','EXPORTED'].includes(state.state)))?state.proposal:null);
  if(!proposal || (proposal.requestId && proposal.requestId!==request.requestId))return null;
  return {id:record?.id||`${request.requestId}:${material.revision}`, request, proposal, revision:material.revision, state:'APPROVED', context:state?.context||request};
}
