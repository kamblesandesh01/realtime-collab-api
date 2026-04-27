/**
 * TypeScript Transpiler Utility
 * Provides in-browser TypeScript to JavaScript transpilation
 */

interface TranspileResult {
  success: boolean;
  code: string;
  error?: string;
}

/**
 * Transpile TypeScript code to JavaScript using esbuild-wasm
 * Falls back to basic ES6 module transpilation if wasm is unavailable
 */
export async function transpileTypeScript(
  typescriptCode: string
): Promise<TranspileResult> {
  if (!typescriptCode.trim()) {
    return { success: true, code: '' };
  }

  try {
    // Try using esbuild for proper transpilation
    const esbuild = (window as any).esbuild;
    if (esbuild && esbuild.transform) {
      try {
        const result = await esbuild.transform(typescriptCode, {
          loader: 'ts',
          target: 'es2020',
        });
        return {
          success: true,
          code: result.code,
        };
      } catch (esbuildError) {
        console.warn('esbuild transpilation failed, using fallback', esbuildError);
      }
    }

    // Fallback: basic TypeScript to JavaScript transpilation
    // Removes type annotations and converts common patterns
    let transpiledCode = typescriptCode;

    // Remove type annotations from function parameters
    transpiledCode = transpiledCode.replace(/:\s*[A-Za-z0-9<>[\]{},\s|&]*(?=[,)=])/g, '');

    // Remove type annotations from variable declarations
    transpiledCode = transpiledCode.replace(/:\s*[A-Za-z0-9<>[\]{},\s|&]*(?==)/g, '');

    // Remove interface declarations
    transpiledCode = transpiledCode.replace(
      /interface\s+\w+\s*(?:<[^>]*>)?\s*{[^}]*}/g,
      ''
    );

    // Remove type declarations
    transpiledCode = transpiledCode.replace(/type\s+\w+\s*=\s*[^;]+;/g, '');

    // Convert 'as' type assertions to basic parentheses casts
    transpiledCode = transpiledCode.replace(/\s+as\s+[A-Za-z0-9<>[\]{}|&\s]+(?=[,\);])/g, '');

    // Remove generic type parameters from classes
    transpiledCode = transpiledCode.replace(/class\s+(\w+)\s*<[^>]*>/g, 'class $1');

    // Remove generic type parameters from function declarations
    transpiledCode = transpiledCode.replace(/<[A-Za-z0-9\s,]*>/g, (match) => {
      // Only remove if it looks like a type parameter (no values)
      if (match.includes('=')) return match;
      return '';
    });

    // Convert export statements (keep them as-is since they'll execute in iframe context)
    transpiledCode = transpiledCode.replace(/export\s+(default\s+)?/g, '');

    // Convert import statements (convert to console warnings since we can't do actual imports)
    transpiledCode = transpiledCode.replace(
      /import\s+.*?from\s+['"][^'"]+['"];?/g,
      (match) => `console.warn('Import statement not supported in sandbox: ${match}')`
    );

    return {
      success: true,
      code: transpiledCode,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      code: '',
      error: `TypeScript transpilation failed: ${errorMessage}`,
    };
  }
}

/**
 * Simple TypeScript syntax validator
 * Checks for common TypeScript-specific syntax errors
 */
export function validateTypeScript(code: string): string | null {
  try {
    // Check for unclosed brackets/braces
    const openBraces = (code.match(/{/g) || []).length;
    const closeBraces = (code.match(/}/g) || []).length;
    if (openBraces !== closeBraces) {
      return `Unmatched braces: ${openBraces} open, ${closeBraces} close`;
    }

    // Check for unclosed parentheses
    const openParens = (code.match(/\(/g) || []).length;
    const closeParens = (code.match(/\)/g) || []).length;
    if (openParens !== closeParens) {
      return `Unmatched parentheses: ${openParens} open, ${closeParens} close`;
    }

    // Check for unclosed brackets
    const openBrackets = (code.match(/\[/g) || []).length;
    const closeBrackets = (code.match(/]/g) || []).length;
    if (openBrackets !== closeBrackets) {
      return `Unmatched brackets: ${openBrackets} open, ${closeBrackets} close`;
    }

    return null;
  } catch {
    return null;
  }
}
