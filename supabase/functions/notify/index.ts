// The Edge runtime's entry point. Everything it does is in handler.ts, which
// the project's tests cover; this file only plugs it in.
import { handle } from './handler.ts';

Deno.serve((request) => handle(request, (name) => Deno.env.get(name), fetch));
