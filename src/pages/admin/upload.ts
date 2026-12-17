import { supabase } from '@/lib/supabase'
import { prepareImage, validateImageFile } from '@/lib/images'

/** Compress and upload a single banner / collection / category image. Returns the storage path. */
export async function uploadSiteImage(file: File, folder: 'banners' | 'collections' | 'categories' | 'site'): Promise<string> {
  const problem = validateImageFile(file)
  if (problem) throw new Error(problem)
  const prep = await prepareImage(file)
  const path = `${folder}/${crypto.randomUUID()}.webp`
  const { error } = await supabase.storage.from('catalogue').upload(path, prep.full, { contentType: 'image/webp', cacheControl: '31536000' })
  if (error) throw error
  return path
}
