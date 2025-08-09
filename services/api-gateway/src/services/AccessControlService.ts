/**
 * Access Control Service
 * Implements proper access controls for ID data and sensitive information
 */

import { logger } from '../utils/logger';
import { auditLogService, AuditContext } from './AuditLogService';

export type Permission = 
  | 'READ_OWN_ID'
  | 'READ_ANY_ID'
  | 'WRITE_OWN_ID'
  | 'WRITE_ANY_ID'
  | 'DELETE_OWN_ID'
  | 'DELETE_ANY_ID'
  | 'ADMIN_ACCESS'
  | 'AUDIT_LOGS'
  | 'SYSTEM_CONFIG';

export type Role = 'USER' | 'LIBRARIAN' | 'ADMIN' | 'SYSTEM';

export interface AccessRequest {
  userId: string;
  targetUserId?: string;
  resource: string;
  action: string;
  context?: Record<string, any>;
}

export interface AccessResult {
  granted: boolean;
  reason: string;
  requiredPermissions: Permission[];
  userPermissions: Permission[];
}

/**
 * Service for managing access control to sensitive data
 */
export class AccessControlService {
  private rolePermissions: Map<Role, Permission[]> = new Map();
  private userRoles: Map<string, Role[]> = new Map();
  private temporaryPermissions: Map<string, { permissions: Permission[]; expires: Date }> = new Map();

  constructor() {
    this.initializeRolePermissions();
  }

  /**
   * Initialize default role permissions
   */
  private initializeRolePermissions(): void {
    // User permissions - can only access their own data
    this.rolePermissions.set('USER', [
      'READ_OWN_ID',
      'WRITE_OWN_ID',
      'DELETE_OWN_ID'
    ]);

    // Librarian permissions - can access user data for verification
    this.rolePermissions.set('LIBRARIAN', [
      'READ_OWN_ID',
      'WRITE_OWN_ID',
      'DELETE_OWN_ID',
      'READ_ANY_ID'
    ]);

    // Admin permissions - full access to user data
    this.rolePermissions.set('ADMIN', [
      'READ_OWN_ID',
      'WRITE_OWN_ID',
      'DELETE_OWN_ID',
      'READ_ANY_ID',
      'WRITE_ANY_ID',
      'DELETE_ANY_ID',
      'AUDIT_LOGS',
      'SYSTEM_CONFIG'
    ]);

    // System permissions - full access for automated processes
    this.rolePermissions.set('SYSTEM', [
      'READ_OWN_ID',
      'WRITE_OWN_ID',
      'DELETE_OWN_ID',
      'READ_ANY_ID',
      'WRITE_ANY_ID',
      'DELETE_ANY_ID',
      'ADMIN_ACCESS',
      'AUDIT_LOGS',
      'SYSTEM_CONFIG'
    ]);

    logger.info('Access control service initialized with role permissions');
  }

  /**
   * Assign role to user
   */
  assignRole(userId: string, role: Role): void {
    const currentRoles = this.userRoles.get(userId) || [];
    if (!currentRoles.includes(role)) {
      currentRoles.push(role);
      this.userRoles.set(userId, currentRoles);
      
      logger.info('Role assigned to user', {
        userId,
        role,
        totalRoles: currentRoles.length
      });
    }
  }

  /**
   * Remove role from user
   */
  removeRole(userId: string, role: Role): void {
    const currentRoles = this.userRoles.get(userId) || [];
    const updatedRoles = currentRoles.filter(r => r !== role);
    
    if (updatedRoles.length !== currentRoles.length) {
      this.userRoles.set(userId, updatedRoles);
      
      logger.info('Role removed from user', {
        userId,
        role,
        remainingRoles: updatedRoles.length
      });
    }
  }

  /**
   * Get user roles
   */
  getUserRoles(userId: string): Role[] {
    return this.userRoles.get(userId) || ['USER']; // Default to USER role
  }

  /**
   * Get user permissions
   */
  getUserPermissions(userId: string): Permission[] {
    const roles = this.getUserRoles(userId);
    const permissions = new Set<Permission>();

    // Add permissions from roles
    for (const role of roles) {
      const rolePerms = this.rolePermissions.get(role) || [];
      rolePerms.forEach(perm => permissions.add(perm));
    }

    // Add temporary permissions if any
    const tempPerms = this.temporaryPermissions.get(userId);
    if (tempPerms && tempPerms.expires > new Date()) {
      tempPerms.permissions.forEach(perm => permissions.add(perm));
    } else if (tempPerms) {
      // Clean up expired temporary permissions
      this.temporaryPermissions.delete(userId);
    }

    return Array.from(permissions);
  }

  /**
   * Grant temporary permissions to user
   */
  grantTemporaryPermissions(
    userId: string,
    permissions: Permission[],
    durationMinutes: number = 60
  ): void {
    const expires = new Date();
    expires.setMinutes(expires.getMinutes() + durationMinutes);

    this.temporaryPermissions.set(userId, {
      permissions,
      expires
    });

    logger.info('Temporary permissions granted', {
      userId,
      permissions,
      expires: expires.toISOString()
    });
  }

  /**
   * Check if user has specific permission
   */
  hasPermission(userId: string, permission: Permission): boolean {
    const userPermissions = this.getUserPermissions(userId);
    return userPermissions.includes(permission);
  }

  /**
   * Check access to ID data
   */
  async checkIDAccess(
    request: AccessRequest,
    auditContext?: AuditContext
  ): Promise<AccessResult> {
    const { userId, targetUserId, resource, action } = request;
    
    try {
      // Determine required permissions based on action and target
      const requiredPermissions = this.determineRequiredPermissions(
        action,
        userId,
        targetUserId
      );

      const userPermissions = this.getUserPermissions(userId);
      
      // Check if user has all required permissions
      const hasAllPermissions = requiredPermissions.every(perm =>
        userPermissions.includes(perm)
      );

      const result: AccessResult = {
        granted: hasAllPermissions,
        reason: hasAllPermissions 
          ? 'Access granted - user has required permissions'
          : `Access denied - missing permissions: ${requiredPermissions.filter(p => !userPermissions.includes(p)).join(', ')}`,
        requiredPermissions,
        userPermissions
      };

      // Log access attempt
      if (auditContext) {
        await auditLogService.logEvent(
          'PERMISSION_CHECK',
          resource,
          auditContext,
          {
            targetUserId,
            action,
            requiredPermissions,
            userPermissions,
            granted: result.granted
          },
          result.granted,
          result.granted ? undefined : result.reason
        );
      }

      // Log security violation if access denied
      if (!result.granted && auditContext) {
        await auditLogService.logSecurityViolation(
          'unauthorized_access_attempt',
          resource,
          auditContext,
          {
            targetUserId,
            action,
            missingPermissions: requiredPermissions.filter(p => !userPermissions.includes(p))
          }
        );
      }

      logger.info('Access control check completed', {
        userId,
        targetUserId,
        resource,
        action,
        granted: result.granted,
        reason: result.reason
      });

      return result;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error('Access control check failed', {
        userId,
        targetUserId,
        resource,
        action,
        error: errorMessage
      });

      // Log security violation for system errors
      if (auditContext) {
        await auditLogService.logSecurityViolation(
          'access_control_error',
          resource,
          auditContext,
          {
            targetUserId,
            action,
            error: errorMessage
          }
        );
      }

      return {
        granted: false,
        reason: 'Access control system error',
        requiredPermissions: [],
        userPermissions: []
      };
    }
  }

  /**
   * Determine required permissions for an action
   */
  private determineRequiredPermissions(
    action: string,
    userId: string,
    targetUserId?: string
  ): Permission[] {
    const isOwnData = !targetUserId || userId === targetUserId;

    switch (action.toLowerCase()) {
      case 'read':
      case 'view':
      case 'get':
        return isOwnData ? ['READ_OWN_ID'] : ['READ_ANY_ID'];
      
      case 'write':
      case 'update':
      case 'modify':
        return isOwnData ? ['WRITE_OWN_ID'] : ['WRITE_ANY_ID'];
      
      case 'delete':
      case 'remove':
        return isOwnData ? ['DELETE_OWN_ID'] : ['DELETE_ANY_ID'];
      
      case 'admin':
        return ['ADMIN_ACCESS'];
      
      case 'audit':
        return ['AUDIT_LOGS'];
      
      default:
        // Default to most restrictive - require admin access for unknown actions
        return ['ADMIN_ACCESS'];
    }
  }

  /**
   * Check if user can access another user's data
   */
  canAccessUserData(requestingUserId: string, targetUserId: string): boolean {
    if (requestingUserId === targetUserId) {
      return true; // Can always access own data
    }

    const permissions = this.getUserPermissions(requestingUserId);
    return permissions.includes('READ_ANY_ID') || permissions.includes('ADMIN_ACCESS');
  }

  /**
   * Check if user can modify another user's data
   */
  canModifyUserData(requestingUserId: string, targetUserId: string): boolean {
    if (requestingUserId === targetUserId) {
      return this.hasPermission(requestingUserId, 'WRITE_OWN_ID');
    }

    const permissions = this.getUserPermissions(requestingUserId);
    return permissions.includes('WRITE_ANY_ID') || permissions.includes('ADMIN_ACCESS');
  }

  /**
   * Check if user can delete another user's data
   */
  canDeleteUserData(requestingUserId: string, targetUserId: string): boolean {
    if (requestingUserId === targetUserId) {
      return this.hasPermission(requestingUserId, 'DELETE_OWN_ID');
    }

    const permissions = this.getUserPermissions(requestingUserId);
    return permissions.includes('DELETE_ANY_ID') || permissions.includes('ADMIN_ACCESS');
  }

  /**
   * Get access control statistics
   */
  getAccessControlStats(): {
    totalUsers: number;
    roleDistribution: Record<Role, number>;
    temporaryPermissions: number;
  } {
    const roleDistribution: Record<Role, number> = {
      USER: 0,
      LIBRARIAN: 0,
      ADMIN: 0,
      SYSTEM: 0
    };

    for (const roles of this.userRoles.values()) {
      for (const role of roles) {
        roleDistribution[role]++;
      }
    }

    return {
      totalUsers: this.userRoles.size,
      roleDistribution,
      temporaryPermissions: this.temporaryPermissions.size
    };
  }

  /**
   * Clean up expired temporary permissions
   */
  cleanupExpiredPermissions(): number {
    const now = new Date();
    let cleanedCount = 0;

    for (const [userId, tempPerms] of this.temporaryPermissions.entries()) {
      if (tempPerms.expires <= now) {
        this.temporaryPermissions.delete(userId);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      logger.info('Cleaned up expired temporary permissions', {
        cleanedCount
      });
    }

    return cleanedCount;
  }

  /**
   * Initialize user with default role
   */
  initializeUser(userId: string, role: Role = 'USER'): void {
    if (!this.userRoles.has(userId)) {
      this.assignRole(userId, role);
      
      logger.info('User initialized with default role', {
        userId,
        role
      });
    }
  }

  /**
   * Revoke all permissions for user
   */
  revokeAllPermissions(userId: string): void {
    this.userRoles.delete(userId);
    this.temporaryPermissions.delete(userId);
    
    logger.info('All permissions revoked for user', {
      userId
    });
  }
}

// Export singleton instance
export const accessControlService = new AccessControlService();