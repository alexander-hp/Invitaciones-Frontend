// CloudFront Functions, viewer-request, attached only to the static origin.
// API traffic must have a separate /api and /api/* behavior without this function.
function handler(event) {
  var request = event.request;
  if (request.method !== 'GET' && request.method !== 'HEAD') return request;

  var uri = request.uri;
  if (uri === '/privacidad' || uri === '/privacidad/') {
    request.uri = '/privacidad/index.html';
    return request;
  }
  if (uri === '/eliminacion-de-datos' || uri === '/eliminacion-de-datos/') {
    request.uri = '/eliminacion-de-datos/index.html';
    return request;
  }

  // Match registered Angular locations rather than treating all origin errors as SPA routes.
  var route = uri.replace(/\/$/, '');
  var staticRoute = /^(?:|\/(?:landing|inicio|login|register|password-reset(?:\/confirm)?|contact|dashboard|events|documentacion|api-docs|unauthorized)|\/new\/(?:landing|login|register|password-reset(?:\/confirm)?|dashboard|events|mesa|contact|plan|template-management|analytics|custom-templates|dj|guia|documentacion|unauthorized|demo\/visual-editor|admin\/(?:analytics|storage|requests|template-management|templates)))$/;
  var dynamicRoute = /^(?:\/(?:i|v|e|check-in|external-access|events)\/[^/]+|\/embed\/[^/]+\/[^/]+|\/invitations\/[^/]+\/editor|\/new\/(?:member-invite|check-in|external-access|dj|e|v)\/[^/]+|\/new\/i\/[^/]+(?:\/my-activity)?|\/new\/events\/[^/]+(?:\/seating)?|\/new\/embed\/[^/]+\/[^/]+|\/new\/invitations\/[^/]+\/(?:editor|visual-editor|pass-editor|sections))$/;
  if (staticRoute.test(route) || dynamicRoute.test(route)) request.uri = '/index.html';
  return request;
}
