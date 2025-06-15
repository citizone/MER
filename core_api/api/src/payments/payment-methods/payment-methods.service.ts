import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CreatePaymentMethodDto } from '@payments-method/dto/create-payment-method.dto';
import { UpdatePaymentMethodDto } from '@payments-method/dto/update-payment-method.dto';
import { PaymentMethodDto } from '@payments-method/dto/payment-method.dto';
import { PaginatedPaymentMethodResponseDto } from '@payments-method/dto/paginated-payment-method-response.dto';
import { v4 as uuidv4 } from 'uuid';

// Không cần slugify cho payment methods vì chúng ta dùng 'code' làm định danh duy nhất.

interface PaymentMethod {
	id: string;
	name: string;
	code: string; // Unique code like 'CREDIT_CARD', 'MOMO_WALLET', 'COD'
	description?: string;
	logoUrl?: string;
	instructions?: string;
	configuration?: Record<string, any>; // Sensitive keys should be handled via ConfigService, not stored directly if sensitive
	sortOrder?: number;
	isEnabled: boolean;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class PaymentMethodsService {
	private readonly logger = new Logger(PaymentMethodsService.name);
	private paymentMethods: PaymentMethod[] = [];

	// Helper to map internal PaymentMethod to DTO (e.g., to exclude sensitive config)
	private mapToDto(method: PaymentMethod): PaymentMethodDto {
		// eslint-disable-next-line @typescript-eslint/no-unused-vars
		const { configuration, ...rest } = method; // Example: Exclude full config
		return new PaymentMethodDto({
			...rest,
			// Only return non-sensitive parts of configuration or a flag indicating it's configured
			configuration: configuration ? { configured: true, type: configuration.type } : undefined,
		});
	}

	async create(createDto: CreatePaymentMethodDto): Promise<PaymentMethodDto> {
		const { name, code } = createDto;

		if (this.paymentMethods.find(pm => pm.code.toLowerCase() === code.toLowerCase())) {
			throw new ConflictException(`Phương thức thanh toán với mã "${code}" đã tồn tại.`);
		}
		if (this.paymentMethods.find(pm => pm.name.toLowerCase() === name.toLowerCase())) {
			throw new ConflictException(`Phương thức thanh toán với tên "${name}" đã tồn tại.`);
		}

		const newPaymentMethod: PaymentMethod = {
			id: uuidv4(),
			name,
			code: code.toUpperCase(), // Store code in uppercase for consistency
			description: createDto.description,
			logoUrl: createDto.logoUrl,
			instructions: createDto.instructions,
			configuration: createDto.configuration,
			sortOrder: createDto.sortOrder ?? 0,
			isEnabled: createDto.isEnabled ?? true,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.paymentMethods.push(newPaymentMethod);
		this.logger.log(`Created payment method: ${newPaymentMethod.name} (Code: ${newPaymentMethod.code})`);
		return this.mapToDto(newPaymentMethod);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		isEnabled?: boolean,
	): Promise<PaginatedPaymentMethodResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.paymentMethods];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(pm =>
				pm.name.toLowerCase().includes(searchTerm) ||
				pm.code.toLowerCase().includes(searchTerm) ||
				(pm.description && pm.description.toLowerCase().includes(searchTerm)),
			);
		}
		if (isEnabled !== undefined) {
			filtered = filtered.filter(pm => pm.isEnabled === isEnabled);
		}

		filtered.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const dataInternal = filtered.slice(skip, skip + sanitizedLimit);

		return {
			data: dataInternal.map(pm => this.mapToDto(pm)),
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(idOrCode: string): Promise<PaymentMethodDto> {
		const method = this.paymentMethods.find(pm => pm.id === idOrCode || pm.code.toLowerCase() === idOrCode.toLowerCase());
		if (!method) {
			throw new NotFoundException(`Phương thức thanh toán với ID hoặc Mã "${idOrCode}" không tìm thấy.`);
		}
		return this.mapToDto(method);
	}

	async findOneByCode(code: string): Promise<PaymentMethodDto | null> {
		const method = this.paymentMethods.find(pm => pm.code.toLowerCase() === code.toLowerCase());
		return method ? this.mapToDto(method) : null;
	}


	async update(id: string, updateDto: UpdatePaymentMethodDto): Promise<PaymentMethodDto> {
		const index = this.paymentMethods.findIndex(pm => pm.id === id);
		if (index === -1) {
			throw new NotFoundException(`Phương thức thanh toán với ID "${id}" không tìm thấy.`);
		}

		const methodToUpdate = { ...this.paymentMethods[index] };

		// Code is generally not updatable as it's a key identifier
		if (updateDto.code && updateDto.code.toLowerCase() !== methodToUpdate.code.toLowerCase()) {
			this.logger.warn(`Attempt to update code for payment method ${id} was ignored. Code should not be changed.`);
		}

		if (updateDto.name && updateDto.name.toLowerCase() !== methodToUpdate.name.toLowerCase()) {
			if (this.paymentMethods.find(pm => pm.name.toLowerCase() === updateDto.name!.toLowerCase() && pm.id !== id)) {
				throw new ConflictException(`Phương thức thanh toán với tên "${updateDto.name}" đã tồn tại.`);
			}
			methodToUpdate.name = updateDto.name;
		}

		if (updateDto.description !== undefined) methodToUpdate.description = updateDto.description;
		if (updateDto.logoUrl !== undefined) methodToUpdate.logoUrl = updateDto.logoUrl;
		if (updateDto.instructions !== undefined) methodToUpdate.instructions = updateDto.instructions;
		if (updateDto.configuration !== undefined) methodToUpdate.configuration = updateDto.configuration;
		if (updateDto.sortOrder !== undefined) methodToUpdate.sortOrder = updateDto.sortOrder;
		if (updateDto.isEnabled !== undefined) methodToUpdate.isEnabled = updateDto.isEnabled;

		methodToUpdate.updatedAt = new Date();
		this.paymentMethods[index] = methodToUpdate;
		this.logger.log(`Updated payment method: ${methodToUpdate.name} (ID: ${id})`);
		return this.mapToDto(methodToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.paymentMethods.findIndex(pm => pm.id === id);
		if (index === -1) {
			throw new NotFoundException(`Phương thức thanh toán với ID "${id}" không tìm thấy.`);
		}
		// (Nâng cao) Kiểm tra xem phương thức này có đang được sử dụng trong giao dịch nào không.
		this.logger.log(`Removed payment method: ${this.paymentMethods[index].name} (ID: ${id})`);
		this.paymentMethods.splice(index, 1);
	}
}
