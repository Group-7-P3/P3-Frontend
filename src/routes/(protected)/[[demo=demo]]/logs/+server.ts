import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import * as schema from '$lib/server/db/schema';
import { severityByType, type LogType } from '#lib/types.ts';

export const POST: RequestHandler = async ({ request, locals }) => {
	const body = await request.json().catch(() => null);

	if (!body || typeof body.group !== 'string' || typeof body.type !== 'string') {
		throw error(400, 'Invalid log payload');
	}

	const type = body.type as LogType;
	if (!(type in severityByType)) {
		throw error(400, 'Invalid log type');
	}

	const by =
		locals.user?.id ??
		(typeof body.by === 'string' && body.by.trim() ? body.by.trim() : 'anonymous');

	const message = typeof body.message === 'string' ? body.message : undefined;

	await db.insert(schema.log).values({
		by,
		group: body.group,
		type,
		severity: severityByType[type],
		message
	});

	return Response.json({ ok: true }, { status: 201 });
};
