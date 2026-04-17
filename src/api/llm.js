/**
 * LLM Integration Stub
 * 
 * Replaces InvokeLLM.
 * Currently returns placeholder responses.
 * 
 * To connect a real LLM (e.g. OpenAI), implement the actual API call here.
 * All 50+ call sites import from this single module.
 */

/**
 * @param {Object} options
 * @param {string} options.instructions - System instructions for the LLM
 * @param {string} options.prompt - User prompt
 * @param {Object} [options.response_json_schema] - Expected response JSON schema
 * @param {string} [options.image] - Base64 image for vision models  
 * @returns {Promise<any>} The LLM response
 */
export async function InvokeLLM({ instructions, prompt, response_json_schema, image } = {}) {
  console.warn('[LLM] InvokeLLM called but no LLM provider is configured. Returning placeholder.');

  // If a JSON schema is provided, try to return a sensible empty structure
  if (response_json_schema) {
    return buildPlaceholderFromSchema(response_json_schema);
  }

  return '⚠️ AI features are not yet connected. This feature requires an LLM provider (e.g., OpenAI) to be configured.';
}

/**
 * Build a placeholder object matching a JSON schema so downstream code doesn't crash
 */
function buildPlaceholderFromSchema(schema) {
  if (!schema || typeof schema !== 'object') return {};

  const properties = schema.properties || {};
  const result = {};

  for (const [key, prop] of Object.entries(properties)) {
    switch (prop.type) {
      case 'string':
        result[key] = '';
        break;
      case 'number':
      case 'integer':
        result[key] = 0;
        break;
      case 'boolean':
        result[key] = false;
        break;
      case 'array':
        result[key] = [];
        break;
      case 'object':
        result[key] = buildPlaceholderFromSchema(prop);
        break;
      default:
        result[key] = null;
    }
  }

  return result;
}

export default { InvokeLLM };
