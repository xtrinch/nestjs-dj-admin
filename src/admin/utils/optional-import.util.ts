/**
 * Loads an optional peer dependency. Returns `null` when the package itself is not installed;
 * any other failure, such as a broken transitive dependency, is rethrown.
 */
export async function importOptional<TModule>(
  packageName: string,
  load: () => Promise<TModule>,
): Promise<TModule | null> {
  try {
    return await load();
  } catch (error) {
    if (isPackageMissing(error, packageName)) {
      return null;
    }

    throw error;
  }
}

export function requireOptional<TModule>(
  module: TModule | null,
  packageName: string,
  adapterName: string,
): TModule {
  if (!module) {
    throw new Error(`${adapterName} requires "${packageName}". Install it with: npm install ${packageName}`);
  }

  return module;
}

function isPackageMissing(error: unknown, packageName: string): boolean {
  return (
    error instanceof Error
    && (error as NodeJS.ErrnoException).code === 'ERR_MODULE_NOT_FOUND'
    && error.message.includes(`'${packageName}'`)
  );
}
