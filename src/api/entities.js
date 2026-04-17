/**
 * Supabase Data Access Layer (DAL)
 * 
 * Replaces base44.entities.{Entity}.{create|list|filter|update|delete}
 * with Supabase equivalents.
 * 
 * Usage:
 *   import { entities } from '@/api/entities';
 *   const accounts = await entities.Account.filter({ user_id: user.id });
 *   await entities.Account.create({ name: 'My Account', ... });
 */

import { supabase } from './supabaseClient';

/**
 * Get the current user's email from the Supabase session.
 */
async function getCurrentUserId() {
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id || null;
}

/**
 * Create a generic entity accessor for a Supabase table.
 * 
 * @param {string} tableName - The Supabase table name (snake_case)
 * @returns Entity accessor with create, list, filter, update, delete methods
 */
function createEntityAccessor(tableName) {
  return {
    /**
     * Create a new record. Automatically sets `created_by` to current user email.
     * @param {Object} data - The record data
     * @returns {Promise<Object>} The created record
     */
    async create(data) {
      const userId = await getCurrentUserId();
      const payload = {
        ...data,
        user_id: userId,
      };
      
      const { data: result, error } = await supabase
        .from(tableName)
        .insert(payload)
        .select()
        .single();
      
      if (error) {
        console.error(`[entities.${tableName}.create] Error:`, error);
        throw error;
      }
      return result;
    },

    /**
     * List all records, optionally sorted.
     * Base44 signature: .list(sortField, limit)
     * sortField prefixed with '-' means descending.
     * 
     * @param {string} [sortField] - Field to sort by (prefix with '-' for desc)
     * @param {number} [limit=1000] - Max records to return
     * @returns {Promise<Array>} Array of records
     */
    async list(sortField, limit = 1000) {
      let query = supabase.from(tableName).select('*');
      
      if (sortField) {
        const desc = sortField.startsWith('-');
        const field = desc ? sortField.slice(1) : sortField;
        // Map common Base44 field names to Supabase column names
        const mappedField = mapFieldName(field);
        query = query.order(mappedField, { ascending: !desc });
      } else {
        query = query.order('created_at', { ascending: false });
      }
      
      query = query.limit(limit);
      
      const { data, error } = await query;
      
      if (error) {
        console.error(`[entities.${tableName}.list] Error:`, error);
        throw error;
      }
      return data || [];
    },

    /**
     * Filter records by criteria.
     * Base44 signature: .filter(filterObj, sortField, limit)
     * 
     * @param {Object} filterObj - Key-value pairs to filter by (equality)
     * @param {string} [sortField] - Field to sort by (prefix with '-' for desc)
     * @param {number} [limit=1000] - Max records to return
     * @returns {Promise<Array>} Array of matching records
     */
    async filter(filterObj = {}, sortField, limit = 1000) {
      let query = supabase.from(tableName).select('*');
      
      // Apply equality filters
      for (const [key, value] of Object.entries(filterObj)) {
        const mappedKey = mapFieldName(key);
        query = query.eq(mappedKey, value);
      }
      
      if (sortField) {
        const desc = sortField.startsWith('-');
        const field = desc ? sortField.slice(1) : sortField;
        const mappedField = mapFieldName(field);
        query = query.order(mappedField, { ascending: !desc });
      } else {
        query = query.order('created_at', { ascending: false });
      }
      
      if (typeof limit === 'number') {
        query = query.limit(limit);
      }
      
      const { data, error } = await query;
      
      if (error) {
        console.error(`[entities.${tableName}.filter] Error:`, error);
        throw error;
      }
      return data || [];
    },

    /**
     * Update a record by ID.
     * @param {string} id - Record UUID
     * @param {Object} updates - Fields to update
     * @returns {Promise<Object>} The updated record
     */
    async update(id, updates) {
      const { data, error } = await supabase
        .from(tableName)
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (error) {
        console.error(`[entities.${tableName}.update] Error:`, error);
        throw error;
      }
      return data;
    },

    /**
     * Delete a record by ID.
     * @param {string} id - Record UUID
     * @returns {Promise<void>}
     */
    async delete(id) {
      const { error } = await supabase
        .from(tableName)
        .delete()
        .eq('id', id);
      
      if (error) {
        console.error(`[entities.${tableName}.delete] Error:`, error);
        throw error;
      }
    },

    /**
     * Get a single record by ID.
     * @param {string} id - Record UUID
     * @returns {Promise<Object>} The record
     */
    async get(id) {
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) {
        console.error(`[entities.${tableName}.get] Error:`, error);
        throw error;
      }
      return data;
    },
  };
}

/**
 * Map common Base44 field names to actual Supabase column names.
 * Base44 used 'created_date' as a default sort, but Supabase uses 'created_at'.
 */
function mapFieldName(field) {
  const MAP = {
    'created_date': 'created_at',
    'updated_date': 'updated_at',
  };
  return MAP[field] || field;
}

/**
 * All entities mapped to their Supabase table names.
 * Entity names match the Base44 entity names used in the codebase.
 * Table names are snake_case lowercase.
 */
export const entities = {
  Account:            createEntityAccessor('accounts'),
  Trade:              createEntityAccessor('trades'),
  ChecklistItem:      createEntityAccessor('checklist_items'),
  EmotionLog:         createEntityAccessor('emotion_logs'),
  Note:               createEntityAccessor('notes'),
  LearningProgress:   createEntityAccessor('learning_progress'),
  LearningProfile:    createEntityAccessor('learning_profiles'),
  Post:               createEntityAccessor('posts'),
  Comment:            createEntityAccessor('comments'),
  Like:               createEntityAccessor('likes'),
  Follow:             createEntityAccessor('follows'),
  MutedUser:          createEntityAccessor('muted_users'),
  MutedTopic:         createEntityAccessor('muted_topics'),
  Report:             createEntityAccessor('reports'),
  Alert:              createEntityAccessor('alerts'),
  StrategyConfig:     createEntityAccessor('strategy_configs'),
  StrategySignal:     createEntityAccessor('strategy_signals'),
  SupplyDemandZone:   createEntityAccessor('supply_demand_zones'),
  BotRun:             createEntityAccessor('bot_runs'),
  BotOrder:           createEntityAccessor('bot_orders'),
  BotPosition:        createEntityAccessor('bot_positions'),
  BotAuditLog:        createEntityAccessor('bot_audit_logs'),
  SocialPost:         createEntityAccessor('social_posts'),
  SocialComment:      createEntityAccessor('social_comments'),
  SocialLike:         createEntityAccessor('social_likes'),
  SocialRoom:         createEntityAccessor('social_rooms'),
  SocialBookmark:     createEntityAccessor('social_bookmarks'),
  SocialNotification: createEntityAccessor('social_notifications'),
  DashboardLayout:    createEntityAccessor('dashboard_layouts'),
  SignalRating:       createEntityAccessor('signal_ratings'),
  NoteRating:         createEntityAccessor('note_ratings'),
  ResearchSource:     createEntityAccessor('research_sources'),
  // Base44 had a User entity in Moderation — map to profiles
  User:               createEntityAccessor('profiles'),
};

export default entities;
