"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TopicsTopicService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const uuid_1 = require("uuid");
const uuid_2 = require("uuid");
const topics_schema_1 = require("./schemas/topics.schema");
const error_constants_1 = require("../../common/errors/error.constants");
let TopicsTopicService = class TopicsTopicService {
    topicModel;
    constructor(topicModel) {
        this.topicModel = topicModel;
    }
    async checkTopicExists(criteria) {
        if (!criteria.title && !criteria.id)
            return true;
        const query = { $or: [...(criteria.title ? [{ title: criteria.title }] : []), ...(criteria.id ? [{ id: criteria.id }] : [])] };
        const topic = await this.topicModel.findOne(query).lean();
        return !topic;
    }
    async checkTitleAvailability(title, excludeId) {
        const topic = await this.topicModel.findOne({ title, id: { $ne: excludeId } }).lean();
        if (topic)
            throw new common_1.ConflictException(error_constants_1.TOPIC_ERRORS.TITLE_EXISTS(title));
    }
    async create(createTopicDto) {
        try {
            const isAvailable = await this.checkTopicExists({ title: createTopicDto.title });
            if (!isAvailable)
                throw new common_1.ConflictException(error_constants_1.TOPIC_ERRORS.TITLE_EXISTS(createTopicDto.title));
            const newTopic = new this.topicModel({
                ...createTopicDto,
                id: (0, uuid_2.v4)(),
                createdAt: new Date(),
                updatedAt: new Date(),
            });
            return await newTopic.save();
        }
        catch (error) {
            if (error.name === 'ValidationError') {
                throw new common_1.BadRequestException({
                    status: 'error',
                    error: {
                        code: 400,
                        message: 'Validation failed',
                        details: Object.values(error.errors).map((err) => ({
                            property: err.path,
                            message: err.message,
                        })),
                    },
                });
            }
            throw error;
        }
    }
    async getAll() {
        const [topics, total] = await Promise.all([
            this.topicModel.find().lean().select('-__v'),
            this.topicModel.countDocuments(),
        ]);
        return { data: topics, meta: { total } };
    }
    async getTopicPageLimit(page = 1, limit = 10, condition) {
        const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
        const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
        const filter = condition ? {
            $or: [{ title: { $regex: condition, $options: 'i' } }, {
                    description: {
                        $regex: condition,
                        $options: 'i',
                    },
                }],
        } : {};
        const skip = (sanitizedPage - 1) * sanitizedLimit;
        const [topics, total] = await Promise.all([
            this.topicModel.find(filter).skip(skip).limit(sanitizedLimit).lean().select('-__v'),
            this.topicModel.countDocuments(filter),
        ]);
        return {
            data: topics,
            meta: {
                total,
                page: sanitizedPage,
                limit: sanitizedLimit,
                totalPages: Math.ceil(total / sanitizedLimit),
            },
        };
    }
    async searchTopics(query) {
        const { title, category, sortBy, sortOrder = 'asc', page = 1, limit = 10 } = query;
        const filter = {};
        if (title)
            filter.title = { $regex: title, $options: 'i' };
        if (category)
            filter.category = { $regex: category, $options: 'i' };
        const validSortFields = ['title', 'createdAt'];
        const sortField = validSortFields.includes(sortBy ?? '') ? sortBy : 'title';
        const sortDirection = sortOrder === 'desc' ? 'desc' : 'asc';
        const [topics, total] = await Promise.all([
            this.topicModel
                .find(filter)
                .sort([[sortField, sortDirection]])
                .skip((page - 1) * limit)
                .limit(limit)
                .lean()
                .select('-__v'),
            this.topicModel.countDocuments(filter),
        ]);
        return {
            data: topics,
            meta: { total, page, limit },
        };
    }
    async findOne(id) {
        if (!(0, uuid_1.validate)(id))
            throw new common_1.NotFoundException(error_constants_1.TOPIC_ERRORS.INVALID_ID);
        const topic = await this.topicModel.findOne({ id }).lean();
        if (!topic)
            throw new common_1.NotFoundException(error_constants_1.TOPIC_ERRORS.NOT_FOUND(id));
        return topic;
    }
    async update(id, updateTopicDto) {
        if (!(0, uuid_1.validate)(id))
            throw new common_1.NotFoundException(error_constants_1.TOPIC_ERRORS.INVALID_ID);
        if (await this.checkTopicExists({ id }))
            throw new common_1.NotFoundException(error_constants_1.TOPIC_ERRORS.NOT_FOUND(id));
        if (updateTopicDto.title)
            await this.checkTitleAvailability(updateTopicDto.title, id);
        const updatedTopic = await this.topicModel
            .findOneAndUpdate({ id }, updateTopicDto, { new: true })
            .select('-__v');
        if (!updatedTopic)
            throw new common_1.NotFoundException(error_constants_1.TOPIC_ERRORS.NOT_FOUND(id));
        return updatedTopic;
    }
    async remove(id) {
        if (!(0, uuid_1.validate)(id))
            throw new common_1.NotFoundException(error_constants_1.TOPIC_ERRORS.INVALID_ID);
        const deletedTopic = await this.topicModel.findOneAndDelete({ id }).select('-__v');
        if (!deletedTopic)
            throw new common_1.NotFoundException(error_constants_1.TOPIC_ERRORS.NOT_FOUND(id));
        return deletedTopic;
    }
};
exports.TopicsTopicService = TopicsTopicService;
exports.TopicsTopicService = TopicsTopicService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(topics_schema_1.Topic.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object])
], TopicsTopicService);
//# sourceMappingURL=topics-topic.service.js.map