import { Resend } from 'resend';

import { RESEND_API_KEY } from '$app/env/private';

const resend = new Resend(RESEND_API_KEY);

export type Mail = {
	to: string;
	subject: string;
	text: string;
};

export async function sendMail(mail: Mail) {
	console.log(
		'------------------------------------------------------------------------------------'
	);
	console.log('To: ' + mail.to + '\nSubject: ' + mail.subject + '\nText: ' + mail.text);
	console.log(
		'------------------------------------------------------------------------------------'
	);

	const { error } = await resend.emails.send({
		from: 'no-reply@iaid.dk',
		to: mail.to,
		subject: mail.subject,
		html: mail.text
	});

	if (error) {
		throw new Error(`Failed to send email: ${error.message}`);
	}
}
