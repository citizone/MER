import { forwardRef, Module } from '@nestjs/common';
import { ReviewsService } from '@ecommerce-reviews/reviews.service';
import { ReviewsController } from '@ecommerce-reviews/reviews.controller';
import { ProductsModule } from '@ecommerce-production/production.module';
// import { UsersModule } from '../../users/users.module';
import { ReviewsSeederService } from '@ecommerce-reviews/seeders/reviews.seeder'; // Thêm import

@Module({
	imports: [
		forwardRef(() => ProductsModule),
		// forwardRef(() => UsersModule),
	],
	controllers: [ReviewsController],
	providers: [
		ReviewsService,
		ReviewsSeederService, // Thêm vào providers
	],
	exports: [
		ReviewsService,
		ReviewsSeederService, // Thêm vào exports
	],
})
export class ReviewsModule {
}
