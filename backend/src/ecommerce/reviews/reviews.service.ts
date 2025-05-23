import { BadRequestException, forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateReviewDto, ReviewStatus } from '@ecommerce-reviews/dto/create-review.dto';
import { UpdateReviewDto } from '@ecommerce-reviews/dto/update-review.dto';
import { ReviewDto, ReviewedProductInfoDto, ReviewerInfoDto } from '@ecommerce-reviews/dto/review.dto';
import { PaginatedReviewResponseDto } from '@ecommerce-reviews/dto/paginated-review-response.dto';
import { ProductsService } from '@ecommerce-production/production.service'; // Import ProductsService
// import { UsersService } from '../../users/users.service'; // Nếu có UsersService
import { v4 as uuidv4 } from 'uuid';

interface Review {
  id: string;
  productId: string;
  userId?: string;
  reviewerName?: string;
  reviewerEmail?: string;
  rating: number;
  title?: string;
  comment: string;
  status: ReviewStatus;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class ReviewsService {
  private reviews: Review[] = []; // Store reviews trong bộ nhớ

  constructor(
      @Inject(forwardRef(() => ProductsService))
      private readonly productsService: ProductsService,
      // @Inject(forwardRef(() => UsersService))
      // private readonly usersService: UsersService, // Bỏ comment nếu có
  ) {}

  private async mapReviewToDto(review: Review): Promise<ReviewDto> {
    let productInfo: ReviewedProductInfoDto | undefined;
    try {
      const product = await this.productsService.findOne(review.productId); // Tìm sản phẩm bằng ID
      if (product) {
        productInfo = { id: product.id, name: product.name };
      }
    } catch (error) {
      console.warn(`Product with ID "${review.productId}" not found for review "${review.id}".`);
    }

    let reviewerInfo: ReviewerInfoDto | undefined;
    if (review.userId) {
      // try {
      //     const user = await this.usersService.findOne(review.userId);
      //     if (user) reviewerInfo = { id: user.id, name: user.name /* hoặc user.fullName */ };
      // } catch (error) {
      //     console.warn(`User with ID "${review.userId}" not found for review "${review.id}".`);
      //     reviewerInfo = { name: review.reviewerName || 'Người dùng ẩn danh' };
      // }
      // Tạm thời nếu chưa có UsersService:
      reviewerInfo = { id: review.userId, name: review.reviewerName || `User ${review.userId.slice(0,8)}` };
    } else if (review.reviewerName) {
      reviewerInfo = { name: review.reviewerName };
    }


    return new ReviewDto({
      ...review,
      product: productInfo || {id: review.productId, name: 'Sản phẩm không xác định'},
      reviewer: reviewerInfo,
    });
  }

  async create(createDto: CreateReviewDto): Promise<ReviewDto> {
    const { productId, userId, reviewerName, reviewerEmail, rating } = createDto;

    // 1. Kiểm tra sản phẩm tồn tại
    try {
      await this.productsService.findOne(productId);
    } catch (error) {
      throw new BadRequestException(`Sản phẩm với ID "${productId}" không tồn tại.`);
    }

    // 2. Kiểm tra người dùng tồn tại (nếu userId được cung cấp và có UsersService)
    if (userId) {
      // try {
      //     await this.usersService.findOne(userId);
      // } catch (error) {
      //     throw new BadRequestException(`Người dùng với ID "${userId}" không tồn tại.`);
      // }
    } else if (!reviewerName || !reviewerEmail) {
      // Nếu cho phép đánh giá ẩn danh, có thể không cần bước này hoặc chỉ cần reviewerName
      // throw new BadRequestException('Cần cung cấp thông tin người đánh giá (userId hoặc reviewerName và reviewerEmail).');
    }

    // 3. (Tùy chọn) Kiểm tra xem người dùng đã đánh giá sản phẩm này chưa
    // if (userId) {
    //     const existingReview = this.reviews.find(r => r.productId === productId && r.userId === userId);
    //     if (existingReview) {
    //         throw new ConflictException('Bạn đã đánh giá sản phẩm này rồi.');
    //     }
    // }

    const newReviewInternal: Review = {
      id: uuidv4(),
      ...createDto,
      reviewerName: userId ? undefined : reviewerName, // Chỉ lưu reviewerName nếu không có userId
      reviewerEmail: userId ? undefined : reviewerEmail,
      status: createDto.status || ReviewStatus.PENDING,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.reviews.push(newReviewInternal);
    return this.mapReviewToDto(newReviewInternal);
  }

  async findAll(
      page: number = 1,
      limit: number = 10,
      productId?: string,
      userId?: string,
      status?: ReviewStatus,
      minRating?: number,
  ): Promise<PaginatedReviewResponseDto> {
    const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
    const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
    let filtered = [...this.reviews];

    if (productId) {
      filtered = filtered.filter(r => r.productId === productId);
    }
    if (userId) {
      filtered = filtered.filter(r => r.userId === userId);
    }
    if (status) {
      filtered = filtered.filter(r => r.status === status);
    }
    if (minRating !== undefined) {
      filtered = filtered.filter(r => r.rating >= minRating);
    }

    // Sắp xếp theo ngày tạo mới nhất
    filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = filtered.length;
    const totalPages = Math.ceil(total / sanitizedLimit);
    const skip = (sanitizedPage - 1) * sanitizedLimit;
    const dataInternal = filtered.slice(skip, skip + sanitizedLimit);
    const data = await Promise.all(dataInternal.map(r => this.mapReviewToDto(r)));

    return {
      data,
      meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
    };
  }

  async findOne(id: string): Promise<ReviewDto> {
    const reviewInternal = this.reviews.find(r => r.id === id);
    if (!reviewInternal) {
      throw new NotFoundException(`Đánh giá với ID "${id}" không tìm thấy.`);
    }
    return this.mapReviewToDto(reviewInternal);
  }

  async update(id: string, updateDto: UpdateReviewDto): Promise<ReviewDto> {
    const index = this.reviews.findIndex(r => r.id === id);
    if (index === -1) {
      throw new NotFoundException(`Đánh giá với ID "${id}" không tìm thấy.`);
    }

    const reviewToUpdate = { ...this.reviews[index] };

    if (updateDto.rating !== undefined) reviewToUpdate.rating = updateDto.rating;
    if (updateDto.title !== undefined) reviewToUpdate.title = updateDto.title;
    if (updateDto.comment !== undefined) reviewToUpdate.comment = updateDto.comment;
    if (updateDto.status !== undefined) reviewToUpdate.status = updateDto.status;

    reviewToUpdate.updatedAt = new Date();
    this.reviews[index] = reviewToUpdate;
    return this.mapReviewToDto(reviewToUpdate);
  }

  async remove(id: string): Promise<void> {
    const index = this.reviews.findIndex(r => r.id === id);
    if (index === -1) {
      throw new NotFoundException(`Đánh giá với ID "${id}" không tìm thấy.`);
    }
    this.reviews.splice(index, 1);
  }

  // (Tùy chọn) Dùng cho ProductsService để tính rating trung bình
  async getAverageRatingForProduct(productId: string): Promise<number | null> {
    const productReviews = this.reviews.filter(r => r.productId === productId && r.status === ReviewStatus.APPROVED);
    if (productReviews.length === 0) return null;
    const sum = productReviews.reduce((acc, review) => acc + review.rating, 0);
    return sum / productReviews.length;
  }
}
