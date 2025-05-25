import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsObject, IsOptional, IsString, Length } from 'class-validator';
import { TransactionStatus } from '@payments-transaction/dto/create-transaction.dto'; // Import enum
import { PAYMENTS } from '@common/constants/payments'; // Giả sử bạn có file này

const TRANS_PROPS = PAYMENTS.PAYMENTS_TRANSACTION?.UPDATE || {
	GATEWAY_TRANSACTION_ID_EXAMPLE: 'ch_1LqR45ClR4FpA2sd_updated',
	GATEWAY_TRANSACTION_ID_DESC: 'Cập nhật ID giao dịch từ cổng thanh toán.',
	STATUS_EXAMPLE: TransactionStatus.SUCCESSFUL,
	STATUS_DESC: 'Cập nhật trạng thái của giao dịch.',
	DESCRIPTION_EXAMPLE: 'Thanh toán thành công cho đơn hàng #ORDER-123',
	DESCRIPTION_DESC: 'Cập nhật mô tả hoặc ghi chú.',
	METADATA_EXAMPLE: { charge_details: '...', customer_ip: '127.0.0.1' },
	METADATA_DESC: 'Cập nhật dữ liệu meta.',
};

// Thường chỉ cập nhật status, gatewayTransactionId, metadata, hoặc description
export class UpdateTransactionDto {
	@ApiPropertyOptional({
		example: TRANS_PROPS.GATEWAY_TRANSACTION_ID_EXAMPLE,
		description: TRANS_PROPS.GATEWAY_TRANSACTION_ID_DESC,
	})
	@IsString()
	@IsOptional()
	@Length(1, 255)
	gatewayTransactionId?: string;

	@ApiPropertyOptional({
		enum: TransactionStatus,
		example: TRANS_PROPS.STATUS_EXAMPLE,
		description: TRANS_PROPS.STATUS_DESC,
	})
	@IsEnum(TransactionStatus, { message: `Trạng thái giao dịch phải là một trong các giá trị hợp lệ.` })
	@IsOptional()
	status?: TransactionStatus;

	@ApiPropertyOptional({ example: TRANS_PROPS.DESCRIPTION_EXAMPLE, description: TRANS_PROPS.DESCRIPTION_DESC })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({
		type: 'object',
		example: TRANS_PROPS.METADATA_EXAMPLE,
		description: TRANS_PROPS.METADATA_DESC,
		additionalProperties: true, // <<< THÊM DÒNG NÀY
	})
	@IsObject()
	@IsOptional()
	metadata?: Record<string, any>;

	// Các trường như amount, currency, userId, orderId, type thường không được thay đổi sau khi giao dịch được tạo.
}
