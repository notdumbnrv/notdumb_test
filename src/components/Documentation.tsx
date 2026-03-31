import React from 'react';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { FileText, Download } from 'lucide-react';

export const Documentation = () => {
  const exportToPDF = () => {
    const doc = new jsPDF();
    
    // Title
    doc.setFontSize(22);
    doc.text('Documentación del Planificador notDumb', 20, 20);
    
    doc.setFontSize(12);
    doc.text('Fecha: ' + new Date().toLocaleDateString(), 20, 30);

    // Section 1: Resumen General
    doc.setFontSize(16);
    doc.text('1. Resumen General', 20, 45);
    doc.setFontSize(10);
    const overview = [
      'notDumb es un "gimnasio de estudio" digital diseñado para la gestión integral de clases particulares.',
      'El sistema automatiza el emparejamiento entre la disponibilidad de los alumnos y la especialidad de los profesores,',
      'optimizando la creación de grupos reducidos y clases individuales según la urgencia académica.'
    ];
    doc.text(overview, 20, 55);

    // Section 2: Guía de Flujo del Alumno
    doc.setFontSize(16);
    doc.text('2. Guía de Flujo: Alumno', 20, 80);
    doc.setFontSize(10);
    const studentFlow = [
      'Paso 1: Registro/Login - Captura de datos personales, teléfono y validación de menores.',
      'Paso 2: Disponibilidad - El alumno marca sus slots preferidos en una cuadrícula semanal.',
      'Paso 3: Selección de Asignatura - Elección entre Matemáticas, Física, Química o Biología.',
      'Paso 4: Selección de Temas - Navegación por el currículo oficial para elegir sesiones específicas.',
      'Paso 5: Detalles de la Clase - Definición de nivel (0-10), fecha de examen y comentarios.',
      'Paso 6: Subida de Material - Carga de apuntes o ejercicios para revisión del profesor.',
      'Paso 7: Confirmación - Revisión final de la solicitud antes del envío al sistema.'
    ];
    doc.text(studentFlow, 20, 90);

    // Section 3: Guía de Flujo: Administrador
    doc.setFontSize(16);
    doc.text('3. Guía de Flujo: Administrador', 20, 135);
    doc.setFontSize(10);
    const adminFlow = [
      'Paso 1: Dashboard de Solicitudes - Revisión de nuevas peticiones y archivos adjuntos.',
      'Paso 2: Gestión de Profesores - Configuración de especialidades y horarios de la plantilla.',
      'Paso 3: Generación Automática - Ejecución del algoritmo para obtener 3 propuestas de horario.',
      'Paso 4: Optimización Manual - Ajuste de clases o asignación manual de slots vacíos.',
      'Paso 5: Confirmación y Envío - Sincronización final con GoHighLevel y notificación a alumnos.',
      'Paso 6: Exportación - Descarga del horario en formatos XLSX o PNG para difusión.'
    ];
    doc.text(adminFlow, 20, 145);

    // Section 4: Lógica del Algoritmo V7.0
    doc.addPage();
    doc.setFontSize(16);
    doc.text('4. Lógica del Algoritmo de Planificación', 20, 20);
    doc.setFontSize(10);
    const algoLogic = [
      'El motor de planificación utiliza un enfoque heurístico multivariable:',
      '',
      'A. Puntuación de Prioridad:',
      '   - Urgencia (Examen < 7 días): +100 puntos.',
      '   - Alumno Nuevo (Clase de Prueba): +50 puntos.',
      '   - Nivel Crítico (Nota < 4): +30 puntos.',
      '',
      'B. Agrupación por Afinidad:',
      '   - El sistema busca coincidencias exactas en el "Subtema" solicitado.',
      '   - Si no hay coincidencia de subtema, busca afinidad en el "Bloque Temático".',
      '   - Los grupos se limitan a un máximo de 5 alumnos con niveles similares (delta max 1.5).',
      '',
      'C. Restricciones de Salud Académica:',
      '   - No se permiten más de 2 horas diarias por alumno para garantizar la retención.',
      '   - Se prioriza la continuidad del profesor si el alumno ya ha tenido clases previas.'
    ];
    doc.text(algoLogic, 20, 30);

    // Section 5: Especificaciones de Integración
    doc.setFontSize(16);
    doc.text('5. Especificaciones de Integración', 20, 110);
    doc.setFontSize(10);
    const integrationSpecs = [
      'A. GoHighLevel (GHL):',
      '   - Endpoint: https://services.leadconnectorhq.com/contacts/',
      '   - Sincronización de Contactos: Se dispara al completar el registro del alumno.',
      '   - Disparador de Citas: Al confirmar el horario, se crean "Appointments" en el Calendar ID',
      '     configurado, vinculando al alumno con el slot horario y el profesor asignado.',
      '',
      'B. Supabase Storage:',
      '   - Bucket: "student-notes".',
      '   - Estructura: /notes/{student_id}/{filename}.',
      '   - Política de Acceso: Lectura pública para profesores, escritura restringida a alumnos.',
      '',
      'C. Vision IA (Procesamiento Externo):',
      '   - El sistema envía la URL pública del archivo de Supabase al endpoint de IA.',
      '   - La IA devuelve un JSON con el resumen del contenido y conceptos clave detectados.'
    ];
    doc.text(integrationSpecs, 20, 120);

    doc.save('documentacion-planificador-notdumb.pdf');
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-8 space-y-6">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-brand-green/20 flex items-center justify-center text-brand-green">
          <FileText size={24} />
        </div>
        <div>
          <h3 className="text-xl font-bold">Documentación del Sistema</h3>
          <p className="text-white/40 text-sm">Detalles técnicos y funcionales del planificador.</p>
        </div>
      </div>
      
      <div className="space-y-4 text-sm text-white/60">
        <p>Este documento PDF incluye:</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Resumen de funcionalidades clave.</li>
          <li>Guía de flujo de usuario (Alumno y Admin).</li>
          <li>Lógica del algoritmo de planificación.</li>
          <li>Especificaciones de integración con GHL y Supabase.</li>
        </ul>
      </div>

      <button 
        onClick={exportToPDF}
        className="w-full bg-white/10 hover:bg-white/20 text-white py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all"
      >
        <Download size={20} />
        Descargar Documentación PDF
      </button>
    </div>
  );
};
