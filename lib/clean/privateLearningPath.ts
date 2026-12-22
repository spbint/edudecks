// Keep marketing tags and acquisition telemetry off learning and sign-in documents.
export function privateLearningPath(path:string|null|undefined){
 if(!path)return true;
 return /^\/(?:clean-)?my(?:-|\/|$)/i.test(path)||
  /^\/(?:authority-service|learning-preview|auth|login|signup|start-free|reset-password|forgot-password|update-password|capture|account|onboarding)(?:\/|[?#]|$)/i.test(path);
}
