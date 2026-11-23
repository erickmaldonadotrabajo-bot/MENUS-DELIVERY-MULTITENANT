import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabase';
import { AdminIcons } from './AdminIcons';
import { limpiarTexto } from '../../utils/helpers';

const safeArray = (value) => {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    return [];
};

export const AdminModal = ({ isOpen, onClose, type, editItem, categories, products, tienda, onSave }) => {
    const [form, setForm] = useState({});
    const [newTopping, setNewTopping] = useState("");
    const [toppingsList, setToppingsList] = useState([]);
    const [extrasList, setExtrasList] = useState([]);
    const [variantsList, setVariantsList] = useState([]);
    const [uploadingField, setUploadingField] = useState(null);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (isOpen) {
            if (editItem) {
                setForm(editItem);
                setToppingsList(safeArray(editItem.removables));
                setExtrasList(
                    safeArray(editItem.extras).map(ext => ({
                        nombre: ext?.nombre || '',
                        precio: ext?.precio ?? ''
                    }))
                );
                setVariantsList(
                    safeArray(editItem.variantes).map(v => ({
                        grupo: v?.grupo || '',
                        obligatorio: Boolean(v?.obligatorio),
                        alternativas: safeArray(v?.alternativas).map(alt => ({
                            nombre: alt?.nombre || '',
                            precio_extra: alt?.precio_extra ?? 0
                        }))
                    }))
                );
            } else {
                setForm(type === 'product' ? { categoria_id: categories[0]?.id } : {});
                setToppingsList([]);
                setExtrasList([]);
                setVariantsList([]);
            }
            setNewTopping("");
            setUploadingField(null);
            setIsSaving(false);
        }
    }, [isOpen, type, categories, editItem]);

    if (!isOpen) return null;

    const isBusy = uploadingField !== null || isSaving;

    // --- REMOVABLES ---
    const handleAddTopping = () => {
        if (newTopping.trim() !== "") {
            setToppingsList(prev => [...prev, newTopping.trim()]);
            setNewTopping("");
        }
    };
    const removeTopping = (idx) => {
        setToppingsList(prev => prev.filter((_, i) => i !== idx));
    };

    // --- EXTRAS ---
    const handleAddExtra = () => {
        if (extrasList.length < 20) {
            setExtrasList(prev => [...prev, { nombre: '', precio: '' }]);
        }
    };
    const updateExtra = (index, field, value) => {
        setExtrasList(prev =>
            prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
        );
    };
    const removeExtra = (index) => {
        setExtrasList(prev => prev.filter((_, i) => i !== index));
    };

    // --- VARIANTES ---
    const handleAddVariantGroup = () => {
        if (variantsList.length < 10) {
            setVariantsList(prev => [
                ...prev,
                {
                    grupo: '',
                    obligatorio: true,
                    alternativas: [
                        { nombre: '', precio_extra: 0 },
                        { nombre: '', precio_extra: 0 }
                    ]
                }
            ]);
        }
    };
    const updateVariantGroup = (gIdx, field, value) => {
        setVariantsList(prev =>
            prev.map((group, i) => (i === gIdx ? { ...group, [field]: value } : group))
        );
    };
    const removeVariantGroup = (gIdx) => {
        setVariantsList(prev => prev.filter((_, i) => i !== gIdx));
    };
    const handleAddAlternative = (gIdx) => {
        setVariantsList(prev =>
            prev.map((group, i) =>
                i === gIdx
                    ? { ...group, alternativas: [...group.alternativas, { nombre: '', precio_extra: 0 }] }
                    : group
            )
        );
    };
    const updateAlternative = (gIdx, aIdx, field, value) => {
        setVariantsList(prev =>
            prev.map((group, i) =>
                i === gIdx
                    ? {
                          ...group,
                          alternativas: group.alternativas.map((alt, j) =>
                              j === aIdx ? { ...alt, [field]: value } : alt
                          )
                      }
                    : group
            )
        );
    };
    const removeAlternative = (gIdx, aIdx) => {
        setVariantsList(prev =>
            prev.map((group, i) =>
                i === gIdx
                    ? { ...group, alternativas: group.alternativas.filter((_, j) => j !== aIdx) }
                    : group
            )
        );
    };

    // --- MEDIA ---
    const deleteOldFileFromBucket = async (url) => {
        if (!url) return;
        try {
            const urlParts = url.split('/');
            const fileName = urlParts[urlParts.length - 1];
            if (fileName) await supabase.storage.from('productos').remove([fileName]);
        } catch (e) {
            console.error("Fallo al intentar borrar archivo", e);
        }
    };

    const handleRemoveMedia = async (field) => {
        const currentUrl = form[field];
        if (currentUrl && confirm(`¿Estás seguro de eliminar esta imagen?`)) {
            if (currentUrl.includes('supabase.co')) {
                await deleteOldFileFromBucket(currentUrl);
            }
            setForm(prev => ({ ...prev, [field]: null }));
        }
    };

    const handleMediaUpload = async (e, field) => {
        let file = e.target.files[0];
        if (!file) return;

        if (file.size > 10 * 1024 * 1024) return alert("⚠️ Imagen demasiado pesada (Máx 10MB).");
        if (!file.type.startsWith('image/')) return alert("⚠️ Selecciona una IMAGEN válida.");

        const MAX_PHOTOS = tienda?.tiene_panel_admin ? 50 : 25;
        const currentPhotoCount = products.filter(p => p.image_url).length;

        if (currentPhotoCount >= MAX_PHOTOS && !form.image_url) {
            alert(`⛔ LÍMITE ALCANZADO: Tu plan actual solo permite ${MAX_PHOTOS} fotos estratégicas para optimizar la velocidad del menú. Elimina fotos de otros productos para subir una nueva.`);
            return;
        }

        setUploadingField(field);
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('upload_preset', 'menu_productos');
            formData.append('tags', `tienda_${tienda?.id || 'desconocida'}`);

            const CLOUD_NAME = 'b44n7b69';
            const cloudinaryUrl = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;

            const response = await fetch(cloudinaryUrl, { method: 'POST', body: formData });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error?.message || 'Error en Cloudinary');
            }

            const data = await response.json();
            setForm(prev => ({ ...prev, [field]: data.secure_url }));
        } catch (error) {
            console.error("Error al subir a Cloudinary:", error);
            alert("Error al subir la imagen. Verifica tu conexión.");
        } finally {
            setUploadingField(null);
        }
    };

    // --- SUBMIT ---
    const handleSubmit = async (e) => {
        e.preventDefault();

        let finalData;
        if (type === 'category') {
            finalData = {
                nombre: limpiarTexto(form.nombre, 50),
                nota_preparacion: form.nota_preparacion ? limpiarTexto(form.nota_preparacion, 150) : null
            };
        } else {
            const invalidVariant = variantsList.some(v => {
                const hasGroup = (v.grupo || '').trim() !== '';
                const validAlts = (v.alternativas || []).filter(a => (a.nombre || '').trim() !== '').length;
                return (hasGroup && validAlts === 0) || (!hasGroup && validAlts > 0);
            });
            if (invalidVariant) {
                return alert("⚠️ Completa el nombre del grupo y al menos una opción en tus variantes, o elimina el grupo vacío.");
            }

            const cleanToppings = toppingsList
                .map(t => limpiarTexto(t, 50))
                .filter(Boolean);

            const cleanExtras = extrasList
                .filter(ext => (ext.nombre || '').trim() !== '')
                .map(ext => ({
                    nombre: limpiarTexto(ext.nombre, 50),
                    precio: parseFloat(ext.precio) || 0
                }));

            const cleanVariantes = variantsList
                .map(v => ({
                    grupo: limpiarTexto(v.grupo || '', 60),
                    obligatorio: Boolean(v.obligatorio),
                    alternativas: (v.alternativas || [])
                        .filter(alt => (alt.nombre || '').trim() !== '')
                        .map(alt => ({
                            nombre: limpiarTexto(alt.nombre, 50),
                            precio_extra: parseFloat(alt.precio_extra) || 0
                        }))
                }))
                .filter(v => v.grupo !== '' && v.alternativas.length > 0);

            finalData = {
                nombre: limpiarTexto(form.nombre, 80),
                descripcion: form.descripcion ? limpiarTexto(form.descripcion, 250) : null,
                precio: parseFloat(form.precio) || 0,
                categoria_id: form.categoria_id ? Number(form.categoria_id) : categories[0]?.id,
                image_url: form.image_url || null,
                extras: cleanExtras,
                has_extra: cleanExtras.length > 0,
                removables: cleanToppings,
                variantes: cleanVariantes
            };
        }

        setIsSaving(true);
        try {
            const result = await onSave(finalData, editItem?.id);
            if (result !== false) onClose();
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 w-full h-full overflow-hidden">
            <div className="bg-gray-800 w-full max-w-lg rounded-2xl p-6 border border-gray-700 shadow-2xl overflow-y-auto max-h-[90vh]">
                <h2 className="text-2xl font-bold text-white mb-4">
                    {editItem ? 'Editar' : 'Nuevo'} {type === 'category' ? 'Categoría' : 'Producto'}
                </h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-gray-400 text-sm mb-1">Nombre</label>
                        <input
                            required
                            value={form.nombre || ''}
                            className="w-full bg-gray-900 border border-gray-600 rounded-lg p-3 text-white focus:border-orange-500 outline-none"
                            onChange={e => setForm({ ...form, nombre: e.target.value })}
                            disabled={isBusy}
                        />
                    </div>

                    {type === 'category' && (
                        <div>
                            <label className="block text-gray-400 text-sm mb-1">Descripción / Nota</label>
                            <input
                                value={form.nota_preparacion || ''}
                                className="w-full bg-gray-900 border border-gray-600 rounded-lg p-3 text-white outline-none"
                                placeholder="Ej: Especialidad de la casa..."
                                onChange={e => setForm({ ...form, nota_preparacion: e.target.value })}
                                disabled={isBusy}
                            />
                        </div>
                    )}

                    {type === 'product' && (
                        <React.Fragment>
                            <div>
                                <label className="block text-gray-400 text-sm mb-1">Descripción del producto</label>
                                <textarea
                                    value={form.descripcion || ''}
                                    onChange={e => setForm({ ...form, descripcion: e.target.value })}
                                    className="w-full bg-gray-900 border border-gray-600 rounded-lg p-3 text-white outline-none focus:border-orange-500"
                                    rows="2"
                                    placeholder="Ej: Deliciosa combinación de..."
                                    disabled={isBusy}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-gray-400 text-sm mb-1">Precio Base</label>
                                    <input
                                        required
                                        type="number"
                                        step="any"
                                        value={form.precio ?? ''}
                                        className="w-full bg-gray-900 border border-gray-600 rounded-lg p-3 text-white outline-none"
                                        onChange={e => setForm({ ...form, precio: e.target.value })}
                                        disabled={isBusy}
                                    />
                                </div>
                                <div>
                                    <label className="block text-gray-400 text-sm mb-1">Categoría</label>
                                    <select
                                        value={form.categoria_id || ''}
                                        className="w-full bg-gray-900 border border-gray-600 rounded-lg p-3 text-white outline-none"
                                        onChange={e => setForm({ ...form, categoria_id: e.target.value })}
                                        disabled={isBusy}
                                    >
                                        {categories.map(c => (
                                            <option key={c.id} value={c.id}>{c.nombre}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* IMAGEN */}
                            <div>
                                <label className="block text-gray-400 text-sm mb-1">Imagen del Producto (Opcional)</label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={form.image_url || ''}
                                        className="flex-1 bg-gray-900 border border-gray-600 rounded-lg p-3 text-gray-500 outline-none min-w-0"
                                        placeholder="Sube una foto..."
                                        readOnly
                                    />
                                    {form.image_url && (
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveMedia('image_url')}
                                            className="bg-red-900/50 border border-red-700 rounded-lg px-3 text-red-400 hover:bg-red-800 transition shrink-0"
                                            title="Eliminar Imagen"
                                            disabled={isBusy}
                                        >
                                            <AdminIcons.Trash />
                                        </button>
                                    )}
                                    <label
                                        className={`bg-gray-800 border border-gray-600 rounded-lg px-4 flex items-center justify-center cursor-pointer hover:bg-gray-700 transition shrink-0 ${isBusy ? 'opacity-50 pointer-events-none' : ''}`}
                                        title={form.image_url ? "Reemplazar Imagen" : "Subir Imagen"}
                                    >
                                        {uploadingField === 'image_url' ? (
                                            <span className="text-xs text-orange-400 font-bold animate-pulse">Subiendo...</span>
                                        ) : (
                                            <AdminIcons.Upload />
                                        )}
                                        <input
                                            type="file"
                                            accept="image/jpeg, image/png, image/webp"
                                            className="hidden"
                                            onChange={(e) => handleMediaUpload(e, 'image_url')}
                                            disabled={isBusy}
                                        />
                                    </label>
                                </div>
                            </div>

                            {/* VARIANTES / OPCIONES */}
                            <div className="bg-gray-900 p-3 rounded-xl border border-gray-700">
                                <div className="flex justify-between items-center mb-3">
                                    <label className="text-orange-400 text-sm font-bold">Variantes / Opciones</label>
                                    {variantsList.length < 10 && (
                                        <button
                                            type="button"
                                            onClick={handleAddVariantGroup}
                                            className="text-[10px] bg-orange-600 hover:bg-orange-500 px-2 py-1 rounded text-white font-bold transition-all shadow"
                                            disabled={isBusy}
                                        >
                                            + AGREGAR GRUPO
                                        </button>
                                    )}
                                </div>

                                {variantsList.length === 0 && (
                                    <p className="text-xs text-gray-500 italic">Sin variantes (Ej: Elige tu proteína, Tamaño, Sabor).</p>
                                )}

                                <div className="space-y-3">
                                    {variantsList.map((variant, gIdx) => (
                                        <div key={gIdx} className="bg-gray-800/80 p-3 rounded-xl border border-gray-700 space-y-2">
                                            <div className="flex gap-2 items-center">
                                                <input
                                                    type="text"
                                                    placeholder="Ej: Elige tu proteína"
                                                    value={variant.grupo}
                                                    onChange={e => updateVariantGroup(gIdx, 'grupo', e.target.value)}
                                                    className="flex-1 bg-gray-900 border border-gray-600 p-2 rounded-lg text-white text-sm font-bold outline-none focus:border-orange-500 min-w-0"
                                                    disabled={isBusy}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removeVariantGroup(gIdx)}
                                                    className="text-red-500 hover:text-red-400 p-1 shrink-0"
                                                    title="Eliminar grupo"
                                                    disabled={isBusy}
                                                >
                                                    <AdminIcons.Trash />
                                                </button>
                                            </div>

                                            <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none">
                                                <input
                                                    type="checkbox"
                                                    checked={variant.obligatorio}
                                                    onChange={e => updateVariantGroup(gIdx, 'obligatorio', e.target.checked)}
                                                    className="w-4 h-4 accent-orange-500 rounded"
                                                    disabled={isBusy}
                                                />
                                                Selección obligatoria para el cliente
                                            </label>

                                            <div className="space-y-2 pt-1">
                                                {variant.alternativas.map((alt, aIdx) => (
                                                    <div key={aIdx} className="flex gap-2 items-center">
                                                        <input
                                                            type="text"
                                                            placeholder="Opción (Ej: Pollo)"
                                                            value={alt.nombre}
                                                            onChange={e => updateAlternative(gIdx, aIdx, 'nombre', e.target.value)}
                                                            className="flex-1 bg-gray-900 border border-gray-600 p-2 rounded-lg text-white text-xs outline-none focus:border-orange-500 min-w-0"
                                                            disabled={isBusy}
                                                        />
                                                        <div className="relative w-20 sm:w-24 shrink-0">
                                                            <span className="absolute left-2 top-2 text-gray-500 text-xs">+$</span>
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                placeholder="0"
                                                                value={alt.precio_extra ?? ''}
                                                                onChange={e => updateAlternative(gIdx, aIdx, 'precio_extra', e.target.value)}
                                                                className="w-full bg-gray-900 border border-gray-600 py-2 pr-2 pl-6 rounded-lg text-white text-xs outline-none focus:border-orange-500"
                                                                disabled={isBusy}
                                                            />
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeAlternative(gIdx, aIdx)}
                                                            className="text-gray-400 hover:text-red-400 p-1 shrink-0"
                                                            title="Quitar opción"
                                                            disabled={isBusy}
                                                        >
                                                            <AdminIcons.X />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => handleAddAlternative(gIdx)}
                                                className="text-xs text-orange-400 hover:text-orange-300 font-bold pt-1"
                                                disabled={isBusy}
                                            >
                                                + Agregar otra opción
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* REMOVABLES */}
                            <div className="p-3 bg-gray-900 rounded-xl border border-gray-700">
                                <label className="block text-orange-400 text-sm font-bold mb-2">Ingredientes Removibles</label>
                                <div className="flex gap-2 mb-2">
                                    <input
                                        className="flex-1 min-w-0 bg-gray-800 border border-gray-600 rounded-lg p-2 text-white text-sm outline-none"
                                        placeholder="Ej: Cebolla"
                                        value={newTopping}
                                        onChange={(e) => setNewTopping(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTopping())}
                                        disabled={isBusy}
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddTopping}
                                        className="bg-gray-700 px-3 rounded-lg text-white hover:bg-gray-600"
                                        disabled={isBusy}
                                    >
                                        <AdminIcons.Plus />
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {toppingsList.map((t, i) => (
                                        <span key={i} className="bg-orange-600/20 text-orange-200 text-xs px-2 py-1 rounded-full flex items-center gap-1 border border-orange-600/40">
                                            {t}
                                            <button type="button" onClick={() => removeTopping(i)} className="hover:text-white" disabled={isBusy}>
                                                <AdminIcons.X />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* EXTRAS */}
                            <div className="bg-gray-900 p-3 rounded-xl border border-gray-700">
                                <div className="flex justify-between items-center mb-3">
                                    <label className="text-orange-400 text-sm font-bold">Extras del Producto (Máx 20)</label>
                                    {extrasList.length < 20 && (
                                        <button
                                            type="button"
                                            onClick={handleAddExtra}
                                            className="text-[10px] bg-orange-600 hover:bg-orange-500 px-2 py-1 rounded text-white font-bold transition-all shadow"
                                            disabled={isBusy}
                                        >
                                            + AGREGAR
                                        </button>
                                    )}
                                </div>
                                {extrasList.length === 0 && <p className="text-xs text-gray-500 italic mb-2">Sin extras configurados.</p>}
                                <div className="space-y-2">
                                    {extrasList.map((ext, i) => (
                                        <div key={i} className="flex gap-2 items-center">
                                            <input
                                                type="text"
                                                placeholder="Ej: Queso Extra"
                                                value={ext.nombre}
                                                onChange={e => updateExtra(i, 'nombre', e.target.value)}
                                                className="flex-1 bg-gray-800 border border-gray-600 p-2 rounded-lg text-white text-sm outline-none focus:border-orange-500 min-w-0"
                                                disabled={isBusy}
                                            />
                                            <div className="relative w-20 sm:w-24 shrink-0">
                                                <span className="absolute left-2 top-2 text-gray-500 text-sm">$</span>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    placeholder="0"
                                                    value={ext.precio ?? ''}
                                                    onChange={e => updateExtra(i, 'precio', e.target.value)}
                                                    className="w-full bg-gray-800 border border-gray-600 py-2 pr-2 pl-6 rounded-lg text-white text-sm outline-none focus:border-orange-500"
                                                    disabled={isBusy}
                                                />
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => removeExtra(i)}
                                                className="text-red-500 hover:text-red-400 p-1 shrink-0"
                                                disabled={isBusy}
                                            >
                                                <AdminIcons.Trash />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </React.Fragment>
                    )}

                    <button
                        type="submit"
                        className="w-full bg-orange-600 hover:bg-orange-500 text-white font-bold py-3 rounded-xl mt-4 shadow-lg disabled:opacity-50"
                        disabled={isBusy}
                    >
                        {isSaving ? 'GUARDANDO...' : `GUARDAR ${type === 'category' ? 'CATEGORÍA' : 'PRODUCTO'}`}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-full text-gray-400 py-2 hover:text-white transition-colors"
                        disabled={isBusy}
                    >
                        Cancelar
                    </button>
                </form>
            </div>
        </div>
    );
};