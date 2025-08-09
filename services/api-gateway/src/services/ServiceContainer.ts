import { IAuthService } from './interfaces/IAuthService';
import { IUserService } from './interfaces/IUserService';
import { ICatalogService } from './interfaces/ICatalogService';
import { IRecommendationService } from './interfaces/IRecommendationService';
import { ISearchService } from './interfaces/ISearchService';
import { IFamilyService } from './interfaces/IFamilyService';
import { IIlsService } from './interfaces/IIlsService';
import { IIDProcessingService } from './interfaces/IIDProcessingService';
import { IlsService } from './IlsService';
import { AuthService } from './AuthService';
import { UserService } from './UserService';
import { CatalogService } from './CatalogService';
import { FamilyService } from './FamilyService';
import { RecommendationService } from './RecommendationService';
import { BorrowedItemService } from './BorrowedItemService';
import { AvailabilityService } from './AvailabilityService';
import { QueuedIDProcessingService } from './QueuedIDProcessingService';

/**
 * Service container for dependency injection
 * Manages service instances and provides access to them
 */
export class ServiceContainer {
  private static instance: ServiceContainer;
  
  private services: Map<string, any> = new Map();
  
  private constructor() {
    // Initialize with default service implementations
    this.registerService('ilsService', new IlsService());
    this.registerService('authService', new AuthService());
    this.registerService('userService', new UserService());
    this.registerService('familyService', new FamilyService());
    this.registerService('recommendationService', new RecommendationService());
    this.registerService('availabilityService', new AvailabilityService());
    // this.registerService('idProcessingService', new QueuedIDProcessingService()); // Temporarily disabled due to Azure config issues
    
    // Create BorrowedItemService first
    const borrowedItemService = new BorrowedItemService();
    this.registerService('borrowedItemService', borrowedItemService);
    
    // Create CatalogService
    const catalogService = new CatalogService();
    this.registerService('catalogService', catalogService);
    
    // Set up the callback between CatalogService and BorrowedItemService
    catalogService.setupBorrowedItemCallback(borrowedItemService);
  }
  
  /**
   * Get singleton instance of ServiceContainer
   */
  public static getInstance(): ServiceContainer {
    if (!ServiceContainer.instance) {
      ServiceContainer.instance = new ServiceContainer();
    }
    return ServiceContainer.instance;
  }
  
  /**
   * Register a service instance
   * @param name Service name
   * @param instance Service instance
   */
  public registerService<T>(name: string, instance: T): void {
    this.services.set(name, instance);
  }
  
  /**
   * Get a service instance by name
   * @param name Service name
   */
  public getService<T>(name: string): T {
    const service = this.services.get(name);
    if (!service) {
      throw new Error(`Service '${name}' not registered`);
    }
    return service as T;
  }
  
  /**
   * Get ILS service instance
   */
  public getIlsService(): IIlsService {
    return this.getService<IIlsService>('ilsService');
  }
  
  /**
   * Get auth service instance
   */
  public getAuthService(): IAuthService {
    return this.getService<IAuthService>('authService');
  }
  
  /**
   * Get user service instance
   */
  public getUserService(): IUserService {
    return this.getService<IUserService>('userService');
  }
  
  /**
   * Get catalog service instance
   */
  public getCatalogService(): ICatalogService {
    return this.getService<ICatalogService>('catalogService');
  }
  
  /**
   * Get recommendation service instance
   */
  public getRecommendationService(): IRecommendationService {
    return this.getService<IRecommendationService>('recommendationService');
  }
  
  /**
   * Get search service instance
   */
  public getSearchService(): ISearchService {
    return this.getService<ISearchService>('searchService');
  }
  
  /**
   * Get family service instance
   */
  public getFamilyService(): IFamilyService {
    return this.getService<IFamilyService>('familyService');
  }
  
  /**
   * Get borrowed item service instance
   */
  public getBorrowedItemService(): BorrowedItemService {
    return this.getService<BorrowedItemService>('borrowedItemService');
  }

  /**
   * Get ID processing service instance
   */
  public getIDProcessingService(): IIDProcessingService {
    return this.getService<IIDProcessingService>('idProcessingService');
  }
  
  /**
   * Initialize all services
   */
  public async initializeServices(): Promise<void> {
    for (const [name, service] of this.services.entries()) {
      if (typeof service.initialize === 'function') {
        try {
          await service.initialize();
          console.log(`Service '${name}' initialized successfully`);
        } catch (error) {
          console.error(`Failed to initialize service '${name}':`, error);
        }
      }
    }
  }
  
  /**
   * Shutdown all services
   */
  public async shutdownServices(): Promise<void> {
    for (const [name, service] of this.services.entries()) {
      if (typeof service.shutdown === 'function') {
        try {
          await service.shutdown();
          console.log(`Service '${name}' shut down successfully`);
        } catch (error) {
          console.error(`Failed to shut down service '${name}':`, error);
        }
      }
    }
  }
}