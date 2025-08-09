/**
 * Query builder utility for optimized database queries
 * This helps build efficient SQL queries with proper parameterization
 */

import { logger } from './logger';

/**
 * SQL query builder for optimized database queries
 */
export class QueryBuilder {
  private select: string[] = [];
  private from: string = '';
  private joins: string[] = [];
  private where: string[] = [];
  private groupBy: string[] = [];
  private orderBy: string[] = [];
  private limit: number | null = null;
  private offset: number | null = null;
  private params: any[] = [];
  
  /**
   * Add SELECT clause
   * @param columns Columns to select
   */
  public addSelect(columns: string | string[]): QueryBuilder {
    if (Array.isArray(columns)) {
      this.select.push(...columns);
    } else {
      this.select.push(columns);
    }
    return this;
  }
  
  /**
   * Set FROM clause
   * @param table Table name
   */
  public setFrom(table: string): QueryBuilder {
    this.from = table;
    return this;
  }
  
  /**
   * Add JOIN clause
   * @param join Join clause
   */
  public addJoin(join: string): QueryBuilder {
    this.joins.push(join);
    return this;
  }
  
  /**
   * Add WHERE condition
   * @param condition WHERE condition
   * @param params Parameters for the condition
   */
  public addWhere(condition: string, ...params: any[]): QueryBuilder {
    this.where.push(condition);
    this.params.push(...params);
    return this;
  }
  
  /**
   * Add GROUP BY clause
   * @param columns Columns to group by
   */
  public addGroupBy(columns: string | string[]): QueryBuilder {
    if (Array.isArray(columns)) {
      this.groupBy.push(...columns);
    } else {
      this.groupBy.push(columns);
    }
    return this;
  }
  
  /**
   * Add ORDER BY clause
   * @param column Column to order by
   * @param direction Sort direction (ASC or DESC)
   */
  public addOrderBy(column: string, direction: 'ASC' | 'DESC' = 'ASC'): QueryBuilder {
    this.orderBy.push(`${column} ${direction}`);
    return this;
  }
  
  /**
   * Set LIMIT clause
   * @param limit Maximum number of rows to return
   */
  public setLimit(limit: number): QueryBuilder {
    this.limit = limit;
    return this;
  }
  
  /**
   * Set OFFSET clause
   * @param offset Number of rows to skip
   */
  public setOffset(offset: number): QueryBuilder {
    this.offset = offset;
    return this;
  }
  
  /**
   * Add pagination
   * @param page Page number (1-based)
   * @param pageSize Number of items per page
   */
  public addPagination(page: number, pageSize: number): QueryBuilder {
    const offset = (Math.max(1, page) - 1) * pageSize;
    this.setLimit(pageSize);
    this.setOffset(offset);
    return this;
  }
  
  /**
   * Build the SQL query
   * @returns SQL query and parameters
   */
  public build(): { sql: string; params: any[] } {
    try {
      const parts: string[] = [];
      
      // SELECT clause
      if (this.select.length === 0) {
        parts.push('SELECT *');
      } else {
        parts.push(`SELECT ${this.select.join(', ')}`);
      }
      
      // FROM clause
      if (!this.from) {
        throw new Error('FROM clause is required');
      }
      parts.push(`FROM ${this.from}`);
      
      // JOIN clauses
      if (this.joins.length > 0) {
        parts.push(this.joins.join(' '));
      }
      
      // WHERE clause
      if (this.where.length > 0) {
        parts.push(`WHERE ${this.where.join(' AND ')}`);
      }
      
      // GROUP BY clause
      if (this.groupBy.length > 0) {
        parts.push(`GROUP BY ${this.groupBy.join(', ')}`);
      }
      
      // ORDER BY clause
      if (this.orderBy.length > 0) {
        parts.push(`ORDER BY ${this.orderBy.join(', ')}`);
      }
      
      // LIMIT clause
      if (this.limit !== null) {
        parts.push(`LIMIT ${this.limit}`);
      }
      
      // OFFSET clause
      if (this.offset !== null) {
        parts.push(`OFFSET ${this.offset}`);
      }
      
      return {
        sql: parts.join(' '),
        params: this.params
      };
    } catch (error) {
      logger.error('Error building SQL query', { error });
      throw error;
    }
  }
  
  /**
   * Reset the query builder
   */
  public reset(): QueryBuilder {
    this.select = [];
    this.from = '';
    this.joins = [];
    this.where = [];
    this.groupBy = [];
    this.orderBy = [];
    this.limit = null;
    this.offset = null;
    this.params = [];
    return this;
  }
}