// Modelo de saída. Para criar outro layout, copie este objeto e ajuste os valores.
const MODELO = {
  linhaAntes: "6000|X||||", // linha fixa antes de cada registro
  registro: "6100",
  separador: "|",
  colunaVaziaAntesDaUltima: true, // campo vazio entre o valor e o histórico
  finalDaLinha: "||||",
  quebraDeLinha: "\r\n",
};

const file = document.getElementById("fileInput");
const fileContainer = document.querySelector(".file-container");
const fileText = document.querySelector(".file-text");
const fileContent = document.getElementById("fileContent");
const fileColumns = document.getElementById("fileColumns");

let previewContainer = null;

file.addEventListener("change", (e) => {
  const arquivo = e.target.files[0];

  if (!arquivo) {
    console.log("Nenhum arquivo selecionado");
    return;
  }
  if (arquivo) {
    fileContainer.classList.add("has-file");
    const text = fileContent.querySelector("p");
    text.textContent = `${arquivo.name}`;
    fileContent.style.display = "flex";
  } else {
    fileContainer.classList.remove("has-file");
    fileText.textContent = "Clique ou arraste seu arquivo";
  }

  const reader = new FileReader();

  reader.onload = (event) => {
    try {
      const dados = new Uint8Array(event.target.result);
      // cellNF guarda o formato da célula, usado para reconhecer datas e valores
      const workbook = XLSX.read(dados, { type: "array", cellNF: true });
      const primeiraPlanilha = workbook.Sheets[workbook.SheetNames[0]];
      const { colunas, linhas } = lerPlanilha(primeiraPlanilha);

      console.log(
        "Colunas:",
        colunas.map((c) => c.nome),
      );
      console.log("Total de linhas:", linhas.length);

      if (previewContainer) {
        previewContainer.remove();
        previewContainer = null;
      }

      const addCabecalhoBox = document.createElement("input");
      addCabecalhoBox.type = "checkbox";
      addCabecalhoBox.value = "Adicionar cabecalho";
      addCabecalhoBox.checked = false; // o modelo não tem cabeçalho

      const labelCabecalho = document.createElement("label");
      labelCabecalho.style.display = "block";
      labelCabecalho.style.margin = "5px 0";
      labelCabecalho.style.cursor = "pointer";
      labelCabecalho.append(addCabecalhoBox);
      labelCabecalho.append(" Adicionar cabeçalho?");

      fileColumns.innerHTML = "";
      fileColumns.append(labelCabecalho);

      // Mesma ordem do Excel: esquerda -> direita vira cima -> baixo
      colunas.forEach(({ nome }, indice) => {
        const label = document.createElement("label");
        label.style.display = "flex";
        label.style.alignItems = "center";
        label.style.margin = "5px 0";
        label.style.cursor = "grab";
        label.style.gap = "12px";
        label.draggable = true;

        const input = document.createElement("input");
        input.type = "checkbox";
        input.value = indice;
        input.checked = true;
        input.classList.add("escolha");

        label.append(input);
        label.append(` ${nome}`);

        fileColumns.append(label);
      });
      let draggedElement = null;

      fileColumns
        .querySelectorAll('label[draggable="true"]')
        .forEach((label) => {
          label.addEventListener("dragstart", (e) => {
            draggedElement = e.currentTarget;
            e.currentTarget.style.opacity = "0.4";
            e.dataTransfer.effectAllowed = "move";
          });

          label.addEventListener("dragend", (e) => {
            e.currentTarget.style.opacity = "1";
            document
              .querySelectorAll('label[draggable="true"]')
              .forEach((el) => {
                el.style.border = "none";
              });

            label.addEventListener("dragend", (e) => {
              e.target.style.opacity = "1";
              document
                .querySelectorAll('label[draggable="true"]')
                .forEach((el) => {
                  el.style.border = "none";
                });
            });
            e.currentTarget.style.border = "2px dashed #007bff";
          });

          label.addEventListener("dragleave", (e) => {
            e.currentTarget.style.border = "none";
          });

          label.addEventListener("drop", (e) => {
            e.preventDefault();
            e.currentTarget.style.border = "none";

            if (draggedElement && draggedElement !== e.currentTarget) {
              const parent = draggedElement.parentNode;

              if (
                Array.from(parent.children).indexOf(draggedElement) <
                Array.from(parent.children).indexOf(e.currentTarget)
              ) {
                parent.insertBefore(
                  draggedElement,
                  e.currentTarget.nextSibling,
                );
              } else {
                parent.insertBefore(draggedElement, e.currentTarget);
              }
            }
          });
        });

      function atualizarPreview() {
        const labels = fileColumns.querySelectorAll('label[draggable="true"]');
        const escolhidas = [];

        labels.forEach((label) => {
          const checkbox = label.querySelector('input[type="checkbox"]');
          if (checkbox.checked) {
            escolhidas.push(colunas[Number(checkbox.value)]);
          }
        });

        const addHeader = addCabecalhoBox.checked;

        if (previewContainer) previewContainer.remove();
        previewContainer = gerarPreview(linhas, escolhidas, addHeader);
        document.body.appendChild(previewContainer);
      }

      const checkboxes = fileColumns.querySelectorAll(
        'input[type="checkbox"].escolha',
      );
      checkboxes.forEach((checkbox) => {
        checkbox.addEventListener("change", atualizarPreview);
      });

      addCabecalhoBox.addEventListener("change", atualizarPreview);

      atualizarPreview();
    } catch (error) {
      console.error("Erro ao ler arquivo:", error);
    }
  };

  reader.readAsArrayBuffer(arquivo);
});

// Lê a planilha por posição, para manter a ordem e não perder colunas
function lerPlanilha(planilha) {
  if (!planilha["!ref"]) return { colunas: [], linhas: [] };

  const area = XLSX.utils.decode_range(planilha["!ref"]);
  let matriz = [];

  for (let l = area.s.r; l <= area.e.r; l++) {
    const linha = [];
    for (let c = area.s.c; c <= area.e.c; c++) {
      linha.push(planilha[XLSX.utils.encode_cell({ r: l, c })]);
    }
    if (linha.some(temConteudo)) matriz.push(linha);
  }

  if (matriz.length === 0) return { colunas: [], linhas: [] };

  // Se a primeira linha já tem data ou número, a planilha não tem cabeçalho
  const temCabecalho = !matriz[0].some(
    (celula) =>
      celula &&
      (celula.t === "n" || /^\d{2}\/\d{2}\/\d{4}$/.test(String(celula.v))),
  );
  const cabecalho = temCabecalho ? matriz[0] : [];
  if (temCabecalho) matriz = matriz.slice(1);

  const colunas = [];
  for (let i = 0; i <= area.e.c - area.s.c; i++) {
    const titulo = temConteudo(cabecalho[i])
      ? String(cabecalho[i].v).trim()
      : "";
    // colunas totalmente vazias não entram (o modelo já cria o campo vazio)
    if (!matriz.some((linha) => temConteudo(linha[i]))) continue;

    const ehValor =
      /valor/i.test(titulo) ||
      matriz.some((linha) => {
        const celula = linha[i];
        if (!celula || celula.t !== "n" || ehData(celula)) return false;
        return !Number.isInteger(celula.v) || /[#0]\.00/.test(celula.z || "");
      });

    const letra = XLSX.utils.encode_col(area.s.c + i);
    colunas.push({ indice: i, nome: titulo || `Coluna ${letra}`, ehValor });
  }

  return { colunas, linhas: matriz };
}

function temConteudo(celula) {
  return (
    Boolean(celula) && celula.v !== undefined && String(celula.v).trim() !== ""
  );
}

function ehData(celula) {
  return celula.t === "n" && Boolean(celula.z) && XLSX.SSF.is_date(celula.z);
}

function formatarCelula(celula, coluna) {
  if (!temConteudo(celula)) return "";

  if (ehData(celula)) {
    // converte direto do número do Excel, sem problema de fuso horário
    const { d, m, y } = XLSX.SSF.parse_date_code(celula.v);
    return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
  }

  if (coluna.ehValor && celula.t === "n") {
    return celula.v.toFixed(2).replace(".", ",");
  }

  // texto e códigos saem como aparecem no Excel (preserva "08" e "8")
  const texto = String(celula.w ?? celula.v);
  return texto.replace(/[\r\n]+/g, " ").replaceAll(MODELO.separador, " ");
}

function gerarConteudo(dados, colunas, addHeader) {
  const saida = [];

  if (addHeader) {
    saida.push(colunas.map((c) => c.nome).join(MODELO.separador));
  }

  dados.forEach((linha) => {
    const valores = colunas.map((coluna) =>
      formatarCelula(linha[coluna.indice], coluna),
    );

    if (MODELO.colunaVaziaAntesDaUltima && valores.length > 1) {
      valores.splice(valores.length - 1, 0, "");
    }

    saida.push(MODELO.linhaAntes);
    saida.push(
      [MODELO.registro, ...valores].join(MODELO.separador) +
        MODELO.finalDaLinha,
    );
  });

  return saida.join(MODELO.quebraDeLinha) + MODELO.quebraDeLinha;
}

function gerarPreview(dados, colunas, addHeader) {
  const conteudo = gerarConteudo(dados, colunas, addHeader);

  const container = document.createElement("div");
  container.style.marginTop = "50px";
  container.style.padding = "20px";
  container.style.border = "1px solid #ccc";
  container.style.borderRadius = "8px";
  container.style.background = "#f8f9fa";
  container.style.maxHeight = "400px";
  container.style.overflow = "auto";

  const pre = document.createElement("pre");
  pre.style.margin = "0";
  pre.style.fontFamily = "monospace";
  pre.style.fontSize = "14px";
  pre.style.whiteSpace = "pre-wrap";
  pre.style.wordWrap = "break-word";
  pre.textContent = conteudo;

  container.appendChild(pre);

  const button = document.createElement("button");
  button.innerText = "Baixar arquivo";
  button.style.marginTop = "15px";
  button.style.padding = "10px 20px";
  button.style.cursor = "pointer";
  button.addEventListener("click", () => baixar(conteudo));
  container.appendChild(button);

  return container;
}

async function baixar(conteudo) {
  const blob = new Blob([conteudo], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `dados-${Date.now()}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
