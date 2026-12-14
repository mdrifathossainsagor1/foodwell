import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { compressImageFile } from '../../imageCompression'

export default function MenuEditor({ item, categories, onAddCategory, onSubmit, onClose, busy }) {
  const [preview, setPreview] = useState(item.image_path ? `${window.location.origin}${item.image_path}` : '')
  const [category, setCategory] = useState(item.category || categories[0] || '')
  const [newCategory, setNewCategory] = useState('')
  const [categoryError, setCategoryError] = useState('')
  const [categoryBusy, setCategoryBusy] = useState(false)
  const [imageError, setImageError] = useState('')
  const saveCategory = async () => {
    const name = newCategory.trim()
    if (!name) return
    setCategoryBusy(true)
    setCategoryError('')
    try {
      await onAddCategory(name)
      setCategory(name)
      setNewCategory('')
    } catch (error) {
      setCategoryError(error.message)
    } finally {
      setCategoryBusy(false)
    }
  }
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form className="edit-modal" onSubmit={onSubmit} onMouseDown={(event) => event.stopPropagation()}>
        <div className="section-heading"><div><span className="eyebrow">RESTAURANT MENU</span><h2>{item.id ? 'Edit menu item' : 'Add menu item'}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <label>Item name<input name="name" required maxLength="100" defaultValue={item.name} /></label>
        <label>Category<select name="category" required value={category} onChange={(event) => setCategory(event.target.value)}><option value="" disabled>Choose an existing category</option>{categories.map((name) => <option key={name}>{name}</option>)}</select></label>
        <div className="menu-category-create"><label>Add a category once<input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} maxLength="50" placeholder="e.g. Burgers, Drinks" /></label><button type="button" className="secondary-button small-button" disabled={categoryBusy || !newCategory.trim()} onClick={saveCategory}>{categoryBusy ? 'Saving…' : 'Save category'}</button>{categoryError && <small className="form-error" role="alert">{categoryError}</small>}</div>
        {!!categories.length && <div className="menu-category-chips" aria-label="Quick category selection">{categories.map((name) => <button key={name} type="button" className={category === name ? 'selected' : ''} onClick={() => setCategory(name)}>{name}</button>)}</div>}
        <label>Description<input name="description" maxLength="300" defaultValue={item.description} /></label>
        <label>Promotion badge (optional)<input name="promotionLabel" maxLength="80" defaultValue={item.promotion_label || ''} placeholder="Best seller · 10% off" /></label>
        <label>Price (৳)<input name="price" type="number" min="1" max="10000000" step="1" required defaultValue={item.price} /></label>
        <label>Stock quantity (leave blank for unlimited)<input name="stockQuantity" type="number" min="0" max="1000000" step="1" defaultValue={item.stock_quantity ?? ''} placeholder="Unlimited" /><small>Set to 0 to mark this item out of stock. Orders reduce tracked stock automatically.</small></label>
        <label className="upload-field">Product photo<input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
          const file = event.target.files?.[0]
          if (!file) return
          setImageError('')
          try {
            const compressed = await compressImageFile(file)
            const transfer = new DataTransfer()
            transfer.items.add(compressed)
            event.target.files = transfer.files
            setPreview(URL.createObjectURL(compressed))
          } catch (error) { setImageError(error.message) }
        }} /><small>JPEG, PNG or WebP. Images are automatically compressed to 500 KB or less.</small>{imageError && <small className="form-error" role="alert">{imageError}</small>}{preview && <img className="product-preview" src={preview} alt="Selected product preview" />}</label>
        {item.id &&         <label className="checkbox-label"><input type="hidden" name="isAvailable" value={item.is_available ? 'true' : 'false'} /><input type="checkbox" checked={Boolean(item.is_available)} onChange={(event) => { event.currentTarget.form.elements.namedItem('isAvailable').value = String(event.currentTarget.checked) }} /> Available in public store</label>}
        <div className="modal-buttons"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={busy}><Check size={16} /> Save item</button></div>
      </form>
    </div>
  )
}
