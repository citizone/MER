import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '@users-mer/users/users.service';

@Injectable()
export class AuthService {
	constructor(
		private userService: UsersService,
		private jwtService: JwtService,
	) {
	}

	async signIn(
		email: string,
		password: string,
	): Promise<{ access_token: string }> {
		const user = await this.userService.findByNameAndPassword(email, password);
		const payload = { sub: user.id, name: user.name };
		return {
			access_token: await this.jwtService.signAsync(payload),
		};
	}
}