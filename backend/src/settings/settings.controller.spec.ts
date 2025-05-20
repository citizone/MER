import { Test, TestingModule } from '@nestjs/testing';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { CreateSettingDto } from './dto/create-setting.dto';
import { UpdateSettingDto } from './dto/update-setting.dto';
import { SettingDto } from './dto/setting.dto';
import { ConflictException, NotFoundException, HttpStatus } from '@nestjs/common';

// Mock SettingsService
const mockSettingsService = {
  create: jest.fn(),
  findAll: jest.fn(),
  findOne: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
};

describe('SettingsController', () => {
  let controller: SettingsController;
  let service: SettingsService;

  const mockSettingDto = (key: string, value: any, description?: string): SettingDto => {
    return new SettingDto({ key, value, description });
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SettingsController],
      providers: [
        {
          provide: SettingsService,
          useValue: mockSettingsService, // Sử dụng mock service
        },
      ],
    }).compile();

    controller = module.get<SettingsController>(SettingsController);
    service = module.get<SettingsService>(SettingsService); // Thực ra đây là mockSettingsService

    // Reset mocks cho mỗi test
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a setting and return it', async () => {
      const createDto: CreateSettingDto = { key: 'testKey', value: 'testValue', description: 'A test' };
      const expectedResult = mockSettingDto(createDto.key, createDto.value, createDto.description);
      mockSettingsService.create.mockResolvedValue(expectedResult);

      const result = await controller.create(createDto);

      expect(service.create).toHaveBeenCalledWith(createDto);
      expect(result).toEqual(expectedResult);
    });

    it('should propagate ConflictException from service', async () => {
      const createDto: CreateSettingDto = { key: 'testKey', value: 'testValue' };
      mockSettingsService.create.mockRejectedValue(new ConflictException('Test conflict'));

      await expect(controller.create(createDto)).rejects.toThrow(ConflictException);
      expect(service.create).toHaveBeenCalledWith(createDto);
    });
  });

  describe('findAll', () => {
    it('should return an array of settings', async () => {
      const expectedResult = [
        mockSettingDto('key1', 'value1'),
        mockSettingDto('key2', 'value2'),
      ];
      mockSettingsService.findAll.mockResolvedValue(expectedResult);

      const result = await controller.findAll();

      expect(service.findAll).toHaveBeenCalled();
      expect(result).toEqual(expectedResult);
    });
  });

  describe('findOne', () => {
    it('should return a single setting by key', async () => {
      const key = 'testKey';
      const expectedResult = mockSettingDto(key, 'testValue');
      mockSettingsService.findOne.mockResolvedValue(expectedResult);

      const result = await controller.findOne(key);

      expect(service.findOne).toHaveBeenCalledWith(key);
      expect(result).toEqual(expectedResult);
    });

    it('should propagate NotFoundException from service if key not found', async () => {
      const key = 'notFoundKey';
      mockSettingsService.findOne.mockRejectedValue(new NotFoundException());

      await expect(controller.findOne(key)).rejects.toThrow(NotFoundException);
      expect(service.findOne).toHaveBeenCalledWith(key);
    });
  });

  describe('update', () => {
    it('should update a setting and return the updated setting', async () => {
      const key = 'updateKey';
      const updateDto: UpdateSettingDto = { value: 'updatedValue' };
      const expectedResult = mockSettingDto(key, updateDto.value!);
      mockSettingsService.update.mockResolvedValue(expectedResult);

      const result = await controller.update(key, updateDto);

      expect(service.update).toHaveBeenCalledWith(key, updateDto);
      expect(result).toEqual(expectedResult);
    });

    it('should propagate NotFoundException from service if key to update not found', async () => {
      const key = 'notFoundKey';
      const updateDto: UpdateSettingDto = { value: 'updatedValue' };
      mockSettingsService.update.mockRejectedValue(new NotFoundException());

      await expect(controller.update(key, updateDto)).rejects.toThrow(NotFoundException);
      expect(service.update).toHaveBeenCalledWith(key, updateDto);
    });
  });

  describe('remove', () => {
    it('should remove a setting and return void (implicitly)', async () => {
      const key = 'removeKey';
      mockSettingsService.remove.mockResolvedValue(undefined); // remove service method trả về Promise<void>

      // Controller method được đánh dấu @HttpCode(HttpStatus.NO_CONTENT)
      // và trả về Promise<void>, nên kết quả thực tế sẽ là undefined
      // và HTTP status sẽ là 204
      await expect(controller.remove(key)).resolves.toBeUndefined();
      expect(service.remove).toHaveBeenCalledWith(key);
    });

    it('should propagate NotFoundException from service if key to remove not found', async () => {
      const key = 'notFoundKey';
      mockSettingsService.remove.mockRejectedValue(new NotFoundException());

      await expect(controller.remove(key)).rejects.toThrow(NotFoundException);
      expect(service.remove).toHaveBeenCalledWith(key);
    });
  });
});