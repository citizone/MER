import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '@users/users.service';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
	constructor(
		private usersService: UsersService,
		private jwtService: JwtService
	) {}

	async signIn(
		name: string,
		password: string,
	): Promise<{ access_token: string }> {
		const user = await this.usersService.findByNameAndPassword(name,password);
		const payload = { sub: user.id, name: user.name };
		return {
			access_token: await this.jwtService.signAsync(payload),
		};
	}
}
