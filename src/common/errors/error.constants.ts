export const USER_ERRORS = {
	EMAIL_EXISTS: (email: string) => `User with email ${email} already exists`,
	NOT_FOUND: (id: string) => `User with id ${id} not found`,
	NOT_EMAIL_FOUND: (email: string) => `User with email ${email} not found`,
	INVALID_ID: 'Invalid UUID format for user ID',
	EMAIL_OR_ID_EXISTS: (email?: string, id?: string) =>
		`User with ${email ? `email ${email}` : ''}${email && id ? ' or ' : ''}${id ? `id ${id}` : ''} already exists`,
};